import { describe, expect, it } from 'vitest';
import { buildRound, scramble, tierTargets } from './round';
import { BANK } from './bank';
import type { Question, Tier } from './types';
import { validateQuestions } from './validate';

// Deterministic RNG so the tests are repeatable.
const seeded = (s: number) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const allFields = [...new Set(BANK.map((q) => q.field))];
const all: Tier[] = [1, 2, 3];

describe('tierTargets', () => {
  it('splits 10 questions 4 / 4 / 2', () => {
    expect([...tierTargets(all, 10)]).toEqual([[1, 4], [2, 4], [3, 2]]);
  });
  it('renormalizes when tiers are deselected', () => {
    expect([...tierTargets([2, 3], 9)]).toEqual([[2, 6], [3, 3]]);
    expect([...tierTargets([3], 10)]).toEqual([[3, 10]]);
  });
});

describe('buildRound', () => {
  it('builds 10 distinct questions with the 40/40/20 mix', () => {
    for (let s = 1; s < 30; s++) {
      const r = buildRound(BANK, { fields: allFields, tiers: all, count: 10 }, seeded(s));
      expect(r).toHaveLength(10);
      expect(new Set(r.map((x) => x.q.id)).size).toBe(10);
      const n = (t: number) => r.filter((x) => x.q.tier === t).length;
      expect([n(1), n(2), n(3)]).toEqual([4, 4, 2]);
    }
  });
  it('keeps every choice and item and only shuffles them', () => {
    for (let s = 1; s < 20; s++) {
      const r = buildRound(BANK, { fields: allFields, tiers: all, count: 10 }, seeded(s));
      for (const { q, choices, items } of r) {
        expect([...choices].sort()).toEqual([...(q.choices ?? [])].sort());
        expect([...items].sort()).toEqual([...(q.items ?? [])].sort());
      }
    }
  });
  it('leaves out excluded (flagged) questions', () => {
    const exclude = new Set(BANK.filter((q) => q.field === 'Law').slice(0, 3).map((q) => q.id));
    for (let s = 1; s < 20; s++) {
      const r = buildRound(BANK, { fields: ['Law'], tiers: all, count: 10, exclude }, seeded(s));
      expect(r.some((x) => exclude.has(x.q.id))).toBe(false);
    }
  });
  it('never serves ordering items already in order', () => {
    const rng = seeded(11);
    for (let i = 0; i < 200; i++) expect(scramble(['a', 'b', 'c'], rng)).not.toEqual(['a', 'b', 'c']);
  });
  it('respects the field filter and fills a short tier from others', () => {
    const r = buildRound(BANK, { fields: ['Law', 'Physics'], tiers: all, count: 10 }, seeded(3));
    expect(r).toHaveLength(10);
    expect(r.every((x) => x.q.field === 'Law' || x.q.field === 'Physics')).toBe(true);
  });
  it('returns fewer questions when the pool is small', () => {
    const n = BANK.filter((q) => q.field === 'Law' && q.tier === 3).length;
    const r = buildRound(BANK, { fields: ['Law'], tiers: [3], count: 10 }, seeded(1));
    expect(r).toHaveLength(Math.min(n, 10));
  });
});

describe('question bank', () => {
  it('passes validation', () => {
    expect(validateQuestions(BANK as Question[])).toEqual([]);
    expect(BANK.length).toBeGreaterThanOrEqual(150);
  });
  it('keeps the 40/40/20 tier mix and ~80% multiple choice in every field', () => {
    for (const f of allFields) {
      const qs = BANK.filter((q) => q.field === f);
      const share = (p: (q: Question) => boolean) => qs.filter(p).length / qs.length;
      expect(share((q) => q.tier === 1)).toBeCloseTo(0.4, 1);
      expect(share((q) => q.tier === 3)).toBeCloseTo(0.2, 1);
      expect(share((q) => q.format === 'multiple_choice')).toBeGreaterThanOrEqual(0.7);
    }
  });
});
