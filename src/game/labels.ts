import type { Format, Question, Tier } from './types';

export const TIER_NAMES: Record<Tier, string> = { 1: 'Undergraduate', 2: 'Advanced', 3: 'Expert' };

export const FORMAT_NAMES: Record<Format, string> = {
  multiple_choice: 'Multiple choice',
  free_text: 'Type the answer',
  ordering: 'Put in order',
  numeric: 'Give a number',
};

/** " (±5%)" or " (±0.05 K)", or "" for an exact answer. */
export function toleranceText(q: Question): string {
  if (q.tolerance) return ` (±${+(q.tolerance * 100).toFixed(2)}%)`;
  if (q.toleranceAbs) return ` (±${q.toleranceAbs}${q.unit ? ` ${q.unit}` : ''})`;
  return '';
}
