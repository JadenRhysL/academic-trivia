import { describe, expect, it } from 'vitest';
import { exportProgress, mergeProgress, parseExport, recentlyCorrect, type AnswerRecord, DAY_MS } from './progress';
import { addDays, dueForReview, localDate, nextDue, reviewSchedule } from './review';
import { computeStats, longestStreak } from './stats';
import { buildRound } from './round';
import { BANK } from './bank';

// A fake clock: local noon on a given day, so tests don't depend on time zones.
const day = (date: string, hour = 12) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, hour).getTime();
};
const ans = (questionId: string, date: string, correct: boolean, hour = 12): AnswerRecord => ({
  questionId, at: day(date, hour), correct, skipped: false, timeMs: 5000, mode: 'mixed',
});

describe('dates', () => {
  it('adds local calendar days across month and year ends', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(localDate(day('2026-03-08', 23))).toBe('2026-03-08');
  });
});

describe('spaced review (fake clock)', () => {
  it('brings a missed question back the next day, not before', () => {
    const s = reviewSchedule([ans('q1', '2026-12-10', false, 21)]);
    expect(dueForReview(s, day('2026-12-10', 23))).toEqual([]);
    expect(dueForReview(s, day('2026-12-11', 0))).toEqual(['q1']);
    expect(nextDue(s, day('2026-12-10'))).toBe('2026-12-11');
  });

  it('steps through 1, 3, 7 and 21 days, then retires the question', () => {
    const log = [ans('q1', '2026-01-01', false)];
    const expectDue = (due: string) => {
      const s = reviewSchedule(log);
      expect(s.get('q1')?.due).toBe(due);
      expect(dueForReview(s, day(addDays(due, -1)))).toEqual([]);
      expect(dueForReview(s, day(due))).toEqual(['q1']);
    };
    expectDue('2026-01-02');
    log.push(ans('q1', '2026-01-02', true));
    expectDue('2026-01-05');
    log.push(ans('q1', '2026-01-05', true));
    expectDue('2026-01-12');
    log.push(ans('q1', '2026-01-12', true));
    expectDue('2026-02-02');
    log.push(ans('q1', '2026-02-02', true));
    expect(reviewSchedule(log).has('q1')).toBe(false);
  });

  it('resets to 1 day on a miss, and ignores correct answers before the due day', () => {
    const log = [ans('q1', '2026-01-01', false), ans('q1', '2026-01-02', true), ans('q1', '2026-01-03', true)];
    expect(reviewSchedule(log).get('q1')).toEqual({ step: 1, due: '2026-01-05' }); // Jan 3 was early
    log.push(ans('q1', '2026-01-05', false));
    expect(reviewSchedule(log).get('q1')).toEqual({ step: 0, due: '2026-01-06' });
  });

  it('never schedules questions that were only answered correctly', () => {
    expect(reviewSchedule([ans('q1', '2026-01-01', true)]).size).toBe(0);
  });

  it('lists the most overdue first', () => {
    const s = reviewSchedule([ans('b', '2026-01-05', false), ans('a', '2026-01-01', false)]);
    expect(dueForReview(s, day('2026-02-01'))).toEqual(['a', 'b']);
  });
});

describe('no repeats too soon', () => {
  const now = day('2026-06-30');
  it('remembers correct answers from the last 30 days only', () => {
    const r = recentlyCorrect([ans('a', '2026-06-01', true), ans('b', '2026-05-30', true, 11), ans('c', '2026-06-20', false)], now);
    expect([...r]).toEqual(['a']);
  });
  it('keeps recent questions out of rounds while others remain', () => {
    const law = BANK.filter((q) => q.field === 'Law');
    const avoid = new Set(law.slice(0, law.length - 10).map((q) => q.id));
    const r = buildRound(BANK, { fields: ['Law'], tiers: [1, 2, 3], count: 10, avoid });
    expect(r.some((x) => avoid.has(x.q.id))).toBe(false);
  });
  it('falls back to recent questions when the filter runs out', () => {
    const law = BANK.filter((q) => q.field === 'Law');
    const avoid = new Set(law.slice(0, law.length - 4).map((q) => q.id));
    const r = buildRound(BANK, { fields: ['Law'], tiers: [1, 2, 3], count: 10, avoid });
    expect(r).toHaveLength(10);
    expect(r.filter((x) => !avoid.has(x.q.id))).toHaveLength(4);
  });
});

describe('stats', () => {
  const q = BANK[0];
  const log = [ans(q.id, '2026-01-01', true), ans(q.id, '2026-01-02', false), ans(q.id, '2026-03-01', true), ans('gone', '2026-03-01', true)];
  it('tallies by field, subfield and tier, ignoring unknown ids', () => {
    const s = computeStats(log, BANK);
    expect(s.overall).toEqual({ answered: 3, correct: 2 });
    const f = s.fields.find((x) => x.name === q.field)!;
    expect(f.tiers[q.tier]).toEqual({ answered: 3, correct: 2 });
    expect(f.subfields.find((x) => x.name === q.subfield)).toMatchObject({ answered: 3, correct: 2 });
  });
  it('filters by date', () => {
    expect(computeStats(log, BANK, day('2026-02-01')).overall).toEqual({ answered: 1, correct: 1 });
  });
  it('finds the longest streak across rounds', () => {
    expect(longestStreak([ans('a', '2026-01-01', true), ans('b', '2026-01-02', true), ans('c', '2026-01-03', false), ans('d', '2026-01-04', true)])).toBe(2);
  });
});

describe('export and import', () => {
  const a = { answers: [{ ...ans('x', '2026-01-01', true), id: 4 }], flags: { x: { reason: 'wrong' as const, at: '2026-01-01T00:00:00Z' } } };
  it('round-trips through JSON', () => {
    const back = parseExport(exportProgress(a));
    expect(back.answers[0]).toMatchObject({ questionId: 'x', correct: true });
    expect(back.flags.x.reason).toBe('wrong');
  });
  it('rejects other files', () => {
    expect(() => parseExport('{"foo":1}')).toThrow(/progress file/);
    expect(() => parseExport('nope')).toThrow(/JSON/);
  });
  it('merges without duplicates', () => {
    const b = { answers: [ans('x', '2026-01-01', true), ans('y', '2026-01-02', false)], flags: { x: { reason: 'unclear' as const, at: '2026-02-01T00:00:00Z' } } };
    const m = mergeProgress(a, b);
    expect(m.answers.map((r) => r.questionId)).toEqual(['x', 'y']);
    expect(m.flags.x.reason).toBe('unclear');
    expect(DAY_MS).toBe(86400000);
  });
});
