import { describe, expect, it } from 'vitest';
import { pointsFor, streakBonus } from './scoring';

describe('scoring', () => {
  it('uses tier base points', () => {
    expect(pointsFor(1, 'multiple_choice', 0)).toBe(100);
    expect(pointsFor(2, 'multiple_choice', 0)).toBe(200);
    expect(pointsFor(3, 'multiple_choice', 0)).toBe(300);
  });
  it('adds 10% per answer in the streak, capped at 50%', () => {
    expect(streakBonus(0)).toBe(0);
    expect(pointsFor(2, 'multiple_choice', 1)).toBe(220);
    expect(pointsFor(2, 'multiple_choice', 3)).toBe(260);
    expect(pointsFor(2, 'multiple_choice', 5)).toBe(300);
    expect(pointsFor(2, 'multiple_choice', 12)).toBe(300);
  });
  it('scores other formats at 1.5x base', () => {
    expect(pointsFor(1, 'free_text', 0)).toBe(150);
    expect(pointsFor(3, 'numeric', 5)).toBe(675);
  });
});
