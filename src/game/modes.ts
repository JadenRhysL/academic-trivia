// Round builders and records for the extra modes: Subject deep dive, Timed blitz and Daily challenge.
import type { AnswerRecord } from './progress';
import { localDate } from './review';
import { serve, shuffle, tierTargets, type Rng } from './round';
import type { Question, RoundQuestion, Tier } from './types';

export const BLITZ_SECONDS = 180;
export const BLITZ_PENALTY_SECONDS = 5;
export const DAILY_COUNT = 5;

/** Subject deep dive: questions from one field (or one subfield), tiers rising through the round. */
export function buildDeepDive(
  bank: Question[],
  field: string,
  subfield: string | null,
  count: number,
  opts: { exclude?: Set<string>; avoid?: Set<string> } = {},
  rng: Rng = Math.random,
): RoundQuestion[] {
  const all = bank.filter((q) => q.field === field && (!subfield || q.subfield === subfield) && !opts.exclude?.has(q.id));
  const fresh = shuffle(all.filter((q) => !opts.avoid?.has(q.id)), rng);
  const recent = shuffle(all.filter((q) => opts.avoid?.has(q.id)), rng);
  const n = Math.min(count, all.length);
  const picked: Question[] = [];
  // Aim for the usual tier mix, using fresh questions first.
  for (const [t, k] of tierTargets([1, 2, 3], n)) {
    const take = (list: Question[]) => {
      for (let i = 0; i < list.length && picked.filter((q) => q.tier === t).length < k; i++)
        if (list[i].tier === t && !picked.includes(list[i])) picked.push(list[i]);
    };
    take(fresh);
    take(recent);
  }
  for (const q of [...fresh, ...recent]) if (picked.length < n && !picked.includes(q)) picked.push(q);
  // Rising difficulty; order within a tier stays random.
  return picked.sort((a, b) => a.tier - b.tier).map((q) => serve(q, rng));
}

/** Timed blitz pool: multiple choice only, fresh questions first, each group shuffled. */
export function blitzPool(bank: Question[], fields: string[], tiers: Tier[], exclude: Set<string>, avoid: Set<string>, rng: Rng = Math.random): RoundQuestion[] {
  const pool = bank.filter((q) => q.format === 'multiple_choice' && fields.includes(q.field) && tiers.includes(q.tier) && !exclude.has(q.id));
  const fresh = shuffle(pool.filter((q) => !avoid.has(q.id)), rng);
  const recent = shuffle(pool.filter((q) => avoid.has(q.id)), rng);
  return [...fresh, ...recent].map((q) => serve(q, rng));
}

/** A small seeded RNG (mulberry32) so everyone gets the same daily questions on the same day. */
export function seededRng(seed: string): Rng {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 3432918353) >>> 0;
  let a = h;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The day's 5 questions: 2 undergraduate, 2 advanced, 1 expert, all from different fields. Same for a given date. */
export function buildDaily(bank: Question[], date: string): RoundQuestion[] {
  const rng = seededRng(`daily:${date}`);
  const sorted = [...bank].sort((a, b) => a.id.localeCompare(b.id)); // independent of file load order
  const picked: Question[] = [];
  for (const t of [1, 1, 2, 2, 3] as Tier[]) {
    const used = new Set(picked.map((q) => q.field));
    const options = sorted.filter((q) => q.tier === t && !used.has(q.field) && !picked.includes(q));
    const list = options.length ? options : sorted.filter((q) => !picked.includes(q));
    picked.push(list[Math.floor(rng() * list.length)]);
  }
  return picked.map((q) => serve(q, rng));
}

export interface DailyDay {
  date: string;
  correct: number;
  answered: number;
  points: number;
}

/** One entry per day with Daily challenge answers, newest first. */
export function dailyHistory(answers: AnswerRecord[]): DailyDay[] {
  const days = new Map<string, DailyDay>();
  for (const a of answers) {
    if (a.mode !== 'daily') continue;
    const date = localDate(a.roundId ?? a.at);
    const d = days.get(date) ?? { date, correct: 0, answered: 0, points: 0 };
    d.answered++;
    if (a.correct) d.correct++;
    d.points += a.points ?? 0;
    days.set(date, d);
  }
  return [...days.values()].sort((a, b) => b.date.localeCompare(a.date));
}

/** Consecutive days, ending today or yesterday, on which the Daily challenge was played. */
export function dailyStreak(history: DailyDay[], today: string, addDays: (d: string, n: number) => string): number {
  const played = new Set(history.map((d) => d.date));
  let day = played.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (played.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

/** Best Timed blitz score: the highest points total of any blitz round. */
export function bestBlitz(answers: AnswerRecord[]): number {
  const rounds = new Map<number, number>();
  for (const a of answers) if (a.mode === 'blitz' && a.roundId !== undefined) rounds.set(a.roundId, (rounds.get(a.roundId) ?? 0) + (a.points ?? 0));
  return Math.max(0, ...rounds.values());
}
