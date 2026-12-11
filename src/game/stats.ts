import type { AnswerRecord } from './progress';
import type { Question, Tier } from './types';

export interface Tally {
  answered: number;
  correct: number;
}
export interface FieldStats extends Tally {
  name: string;
  tiers: Record<Tier, Tally>;
  subfields: (Tally & { name: string; tiers: Record<Tier, Tally> })[];
}
export interface Stats {
  overall: Tally;
  tiers: Record<Tier, Tally>;
  fields: FieldStats[];
}

const blank = (): Tally => ({ answered: 0, correct: 0 });
const tiers = (): Record<Tier, Tally> => ({ 1: blank(), 2: blank(), 3: blank() });
const add = (t: Tally, ok: boolean) => {
  t.answered++;
  if (ok) t.correct++;
};
export const pct = (t: Tally) => (t.answered ? Math.round((100 * t.correct) / t.answered) : null);

/** Accuracy over answers at or after `since`, by field, subfield and tier. Every field in the bank is listed. */
export function computeStats(answers: AnswerRecord[], bank: Question[], since = 0): Stats {
  const byId = new Map(bank.map((q) => [q.id, q]));
  const fields = new Map<string, FieldStats>();
  for (const q of bank) {
    if (!fields.has(q.field)) fields.set(q.field, { name: q.field, ...blank(), tiers: tiers(), subfields: [] });
    const f = fields.get(q.field)!;
    if (!f.subfields.some((s) => s.name === q.subfield)) f.subfields.push({ name: q.subfield, ...blank(), tiers: tiers() });
  }
  const s: Stats = { overall: blank(), tiers: tiers(), fields: [] };
  for (const a of answers) {
    const q = byId.get(a.questionId);
    if (!q || a.at < since) continue;
    const f = fields.get(q.field)!;
    const sub = f.subfields.find((x) => x.name === q.subfield)!;
    for (const t of [s.overall, s.tiers[q.tier], f, f.tiers[q.tier], sub, sub.tiers[q.tier]]) add(t, a.correct);
  }
  s.fields = [...fields.values()].sort((a, b) => a.name.localeCompare(b.name));
  for (const f of s.fields) f.subfields.sort((a, b) => b.answered - a.answered || a.name.localeCompare(b.name));
  return s;
}

/** Longest run of correct answers in the whole log, across rounds. */
export function longestStreak(answers: AnswerRecord[]): number {
  let best = 0;
  let run = 0;
  for (const a of [...answers].sort((x, y) => x.at - y.at)) best = Math.max(best, (run = a.correct ? run + 1 : 0));
  return best;
}
