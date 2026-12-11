import { describe, expect, it } from 'vitest';
import { BANK } from './bank';
import { bestBlitz, blitzPool, buildDaily, buildDeepDive, dailyHistory, dailyStreak } from './modes';
import type { AnswerRecord } from './progress';
import { addDays } from './review';

const at = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, 12).getTime();
};
const rec = (over: Partial<AnswerRecord>): AnswerRecord => ({ questionId: 'x', at: 0, correct: true, skipped: false, timeMs: 1, mode: 'mixed', ...over });

describe('Subject deep dive', () => {
  it('stays in the field and rises in difficulty', () => {
    for (let i = 0; i < 20; i++) {
      const r = buildDeepDive(BANK, 'Law', null, 10);
      expect(r).toHaveLength(10);
      expect(r.every((x) => x.q.field === 'Law')).toBe(true);
      const tiers = r.map((x) => x.q.tier);
      expect(tiers).toEqual([...tiers].sort());
      expect(tiers.filter((t) => t === 1)).toHaveLength(4);
    }
  });
  it('can narrow to one subfield', () => {
    const sub = BANK.find((q) => q.field === 'Religion')!.subfield;
    const r = buildDeepDive(BANK, 'Religion', sub, 10);
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((x) => x.q.subfield === sub)).toBe(true);
  });
  it('prefers questions not recently answered correctly', () => {
    const law = BANK.filter((q) => q.field === 'Law');
    const avoid = new Set(law.slice(0, 5).map((q) => q.id));
    const r = buildDeepDive(BANK, 'Law', null, 10, { avoid });
    const freshCount = law.length - 5;
    if (freshCount >= 10) expect(r.some((x) => avoid.has(x.q.id))).toBe(false);
  });
});

describe('Timed blitz', () => {
  it('uses multiple choice only, fresh first', () => {
    const avoid = new Set(BANK.slice(0, 50).map((q) => q.id));
    const pool = blitzPool(BANK, ['Law', 'History'], [1, 2, 3], new Set(), avoid);
    expect(pool.every((x) => x.q.format === 'multiple_choice')).toBe(true);
    const firstRecent = pool.findIndex((x) => avoid.has(x.q.id));
    if (firstRecent >= 0) expect(pool.slice(firstRecent).every((x) => avoid.has(x.q.id))).toBe(true);
  });
  it('records the best round', () => {
    const log = [rec({ mode: 'blitz', roundId: 1, points: 300 }), rec({ mode: 'blitz', roundId: 1, points: 220 }), rec({ mode: 'blitz', roundId: 2, points: 400 }), rec({ mode: 'mixed', roundId: 3, points: 900 })];
    expect(bestBlitz(log)).toBe(520);
    expect(bestBlitz([])).toBe(0);
  });
});

describe('Daily challenge', () => {
  it('gives the same 5 questions for the same date, in any bank order', () => {
    const a = buildDaily(BANK, '2026-12-11').map((x) => x.q.id);
    const b = buildDaily([...BANK].reverse(), '2026-12-11').map((x) => x.q.id);
    expect(a).toEqual(b);
    expect(a).toHaveLength(5);
    expect(buildDaily(BANK, '2026-12-12').map((x) => x.q.id)).not.toEqual(a);
  });
  it('mixes tiers 2/2/1 from five different fields', () => {
    for (const d of ['2026-01-01', '2026-06-15', '2027-03-03']) {
      const r = buildDaily(BANK, d);
      expect(r.map((x) => x.q.tier)).toEqual([1, 1, 2, 2, 3]);
      expect(new Set(r.map((x) => x.q.field)).size).toBe(5);
    }
  });
  it('builds history and the day streak', () => {
    const log = ['2026-12-09', '2026-12-10', '2026-12-11'].flatMap((d, i) => [
      rec({ mode: 'daily', at: at(d), roundId: at(d), points: 100 * (i + 1) }),
      rec({ mode: 'daily', at: at(d), roundId: at(d), correct: false, points: 0 }),
    ]);
    const h = dailyHistory(log);
    expect(h.map((d) => d.date)).toEqual(['2026-12-11', '2026-12-10', '2026-12-09']);
    expect(h[0]).toMatchObject({ correct: 1, answered: 2, points: 300 });
    expect(dailyStreak(h, '2026-12-11', addDays)).toBe(3);
    expect(dailyStreak(h, '2026-12-12', addDays)).toBe(3);
    expect(dailyStreak(h, '2026-12-13', addDays)).toBe(0);
  });
});
