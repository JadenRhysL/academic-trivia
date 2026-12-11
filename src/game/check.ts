// Answer checking for every format. Pure functions: unit-tested and used by the bank validator.

const ARTICLES = /^(the|a|an) /;

/** Lowercase, drop accents, possessive 's, punctuation and a leading article; collapse spaces. */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]s\b/g, '')
    .replace(/[-–—/_]/g, ' ')
    .replace(/[^\p{L}\p{N} ]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(ARTICLES, '');
}

/** Levenshtein distance, stopping early once it exceeds `max`. */
export function editDistance(a: string, b: string, max = Infinity): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** Free text: exact after normalizing, or one typo for answers of 6 or more letters. */
export function matchesFreeText(given: string, accepted: string[]): boolean {
  const g = normalize(given);
  if (!g) return false;
  return accepted.some((a) => {
    const n = normalize(a);
    if (g === n) return true;
    const letters = n.replace(/ /g, '').length;
    return letters >= 6 && editDistance(g, n, 1) <= 1;
  });
}

/** Parses "1,642", "6.02e23", "−3" or "2 725.5"; returns NaN if it isn't a number. */
export function parseNumber(s: string): number {
  const t = s.trim().replace(/[\s,_]/g, '').replace(/[−–]/g, '-');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return NaN;
  return Number(t);
}

export function matchesNumeric(given: string, answer: number, tolerance = 0, toleranceAbs = 0): boolean {
  const x = parseNumber(given);
  if (Number.isNaN(x)) return false;
  const allowed = Math.max(Math.abs(answer) * tolerance, toleranceAbs) + 1e-9 * Math.max(1, Math.abs(answer));
  return Math.abs(x - answer) <= allowed;
}

export function matchesOrdering(given: string[], items: string[]): boolean {
  return given.length === items.length && given.every((x, i) => x === items[i]);
}
