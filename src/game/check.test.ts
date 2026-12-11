import { describe, expect, it } from 'vitest';
import { editDistance, matchesFreeText, matchesNumeric, matchesOrdering, normalize, parseNumber } from './check';

describe('normalize', () => {
  it('lowercases, strips accents, punctuation and leading articles', () => {
    expect(normalize('  The Wittig Reaction! ')).toBe('wittig reaction');
    expect(normalize('Gödel')).toBe('godel');
    expect(normalize("Brouwer's fixed-point theorem")).toBe('brouwer fixed point theorem');
    expect(normalize('A priori')).toBe('priori');
    expect(normalize('Habeas   corpus.')).toBe('habeas corpus');
  });
});

describe('matchesFreeText', () => {
  const acc = ['Wittig reaction', 'Wittig'];
  it('accepts any listed form', () => {
    expect(matchesFreeText('wittig', acc)).toBe(true);
    expect(matchesFreeText('The WITTIG reaction', acc)).toBe(true);
  });
  it('allows one typo for answers of 6+ letters', () => {
    expect(matchesFreeText('wittg', acc)).toBe(true);
    expect(matchesFreeText('witig reaction', acc)).toBe(true);
    expect(matchesFreeText('spinozza', ['Spinoza'])).toBe(true);
  });
  it('allows no typo for short answers', () => {
    expect(matchesFreeText('aral', ['Aral'])).toBe(true);
    expect(matchesFreeText('arla', ['Aral'])).toBe(false);
  });
  it('rejects two typos and empty input', () => {
    expect(matchesFreeText('spinnozza', ['Spinoza'])).toBe(false);
    expect(matchesFreeText('   ', ['Spinoza'])).toBe(false);
  });
});

describe('editDistance', () => {
  it('computes Levenshtein distance', () => {
    expect(editDistance('kitten', 'sitting')).toBe(3);
    expect(editDistance('abc', 'abc')).toBe(0);
    expect(editDistance('abc', 'abcdef', 1)).toBe(2);
  });
});

describe('numeric', () => {
  it('parses common number forms', () => {
    expect(parseNumber('1,642')).toBe(1642);
    expect(parseNumber('6.02e23')).toBeCloseTo(6.02e23);
    expect(parseNumber('−3')).toBe(-3);
    expect(parseNumber('12 abc')).toBeNaN();
    expect(parseNumber('')).toBeNaN();
  });
  it('matches exactly with no tolerance', () => {
    expect(matchesNumeric('1781', 1781)).toBe(true);
    expect(matchesNumeric('1780', 1781)).toBe(false);
  });
  it('applies relative and absolute tolerance', () => {
    expect(matchesNumeric('104', 100, 0.05)).toBe(true);
    expect(matchesNumeric('106', 100, 0.05)).toBe(false);
    expect(matchesNumeric('2.77', 2.725, 0, 0.05)).toBe(true);
    expect(matchesNumeric('2.8', 2.725, 0, 0.05)).toBe(false);
  });
});

describe('matchesOrdering', () => {
  it('needs every item in place', () => {
    expect(matchesOrdering(['a', 'b', 'c'], ['a', 'b', 'c'])).toBe(true);
    expect(matchesOrdering(['a', 'c', 'b'], ['a', 'b', 'c'])).toBe(false);
  });
});
