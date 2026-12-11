import type { Format, Tier } from './types';

export const BASE_POINTS: Record<Tier, number> = { 1: 100, 2: 200, 3: 300 };
export const STREAK_STEP = 0.1;
export const STREAK_CAP = 0.5;

/** Bonus multiplier for the next answer after `streak` correct answers in a row. */
export function streakBonus(streak: number): number {
  return Math.min(streak * STREAK_STEP, STREAK_CAP);
}

/** Points for a correct answer. Wrong or skipped answers score 0 (no penalty). */
export function pointsFor(tier: Tier, format: Format, streakBefore: number): number {
  const base = BASE_POINTS[tier] * (format === 'multiple_choice' ? 1 : 1.5);
  return Math.round(base * (1 + streakBonus(streakBefore)));
}
