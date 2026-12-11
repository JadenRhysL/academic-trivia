import type { Question, RoundQuestion, Tier } from './types';

export interface RoundOptions {
  fields: string[];
  tiers: Tier[];
  count: number;
  /** Question ids to leave out, e.g. flagged ones. */
  exclude?: Set<string>;
  /** Question ids to use only if the rest run out (answered correctly in the last 30 days). */
  avoid?: Set<string>;
}

/** Questions that match the filters and are not excluded. */
export function eligible(bank: Question[], opts: Omit<RoundOptions, 'count'>): Question[] {
  return bank.filter(
    (q) => opts.fields.includes(q.field) && opts.tiers.includes(q.tier) && !opts.exclude?.has(q.id),
  );
}

/** Default share of each tier in a round (design doc: 40 / 40 / 20). */
export const TIER_MIX: Record<Tier, number> = { 1: 0.4, 2: 0.4, 3: 0.2 };

export type Rng = () => number;

export function shuffle<T>(xs: readonly T[], rng: Rng = Math.random): T[] {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** How many questions of each selected tier a round of `count` should hold. */
export function tierTargets(tiers: Tier[], count: number): Map<Tier, number> {
  const total = tiers.reduce((s, t) => s + TIER_MIX[t], 0);
  const raw = tiers.map((t) => ({ t, x: (TIER_MIX[t] / total) * count }));
  const out = new Map<Tier, number>(raw.map(({ t, x }) => [t, Math.floor(x)]));
  let left = count - [...out.values()].reduce((s, n) => s + n, 0);
  // Hand out the remainder by largest fractional part, easier tier first on ties.
  for (const { t } of raw.slice().sort((a, b) => (b.x % 1) - (a.x % 1) || a.t - b.t)) {
    if (left-- <= 0) break;
    out.set(t, out.get(t)! + 1);
  }
  return out;
}

/**
 * Picks questions for a Mixed round: filtered by field and tier, spread over the
 * selected fields, close to the tier mix. If a tier runs short, other tiers fill in.
 */
export function buildRound(bank: Question[], opts: RoundOptions, rng: Rng = Math.random): RoundQuestion[] {
  const all = eligible(bank, opts);
  const count = Math.min(opts.count, all.length);
  const pool = all.filter((q) => !opts.avoid?.has(q.id));
  const byTier = new Map<Tier, Question[]>();
  for (const t of opts.tiers) byTier.set(t, spreadByField(pool.filter((q) => q.tier === t), rng));

  const picked: Question[] = [];
  for (const [t, n] of tierTargets(opts.tiers, count)) picked.push(...byTier.get(t)!.splice(0, n));
  // Fill any shortfall from whatever is left, still spread across fields...
  if (picked.length < count) {
    const rest = spreadByField([...byTier.values()].flat(), rng);
    picked.push(...rest.slice(0, count - picked.length));
  }
  // ...and only then from questions answered correctly in the last 30 days.
  if (picked.length < count) {
    const recent = spreadByField(all.filter((q) => opts.avoid?.has(q.id)), rng);
    picked.push(...recent.slice(0, count - picked.length));
  }
  return shuffle(picked, rng).map((q) => serve(q, rng));
}

export function serve(q: Question, rng: Rng = Math.random): RoundQuestion {
  return { q, choices: shuffle(q.choices ?? [], rng), items: scramble(q.items ?? [], rng) };
}

/** A Review round: due questions, most overdue first. */
export function buildReviewRound(bank: Question[], dueIds: string[], count: number, exclude = new Set<string>(), rng: Rng = Math.random): RoundQuestion[] {
  const byId = new Map(bank.map((q) => [q.id, q]));
  return dueIds
    .filter((id) => byId.has(id) && !exclude.has(id))
    .slice(0, count)
    .map((id) => serve(byId.get(id)!, rng));
}

/** Shuffles ordering items, never leaving them already in the right order. */
export function scramble(items: string[], rng: Rng = Math.random): string[] {
  if (items.length < 2) return items.slice();
  for (;;) {
    const s = shuffle(items, rng);
    if (s.some((x, i) => x !== items[i])) return s;
  }
}

/** Shuffles, then interleaves by field so a short slice covers many fields. */
function spreadByField(qs: Question[], rng: Rng): Question[] {
  const groups = new Map<string, Question[]>();
  for (const q of shuffle(qs, rng)) {
    if (!groups.has(q.field)) groups.set(q.field, []);
    groups.get(q.field)!.push(q);
  }
  const lists = shuffle([...groups.values()], rng);
  const out: Question[] = [];
  for (let i = 0; out.length < qs.length; i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
}
