import type { Tier } from './types';

export interface Settings {
  fields: string[];
  tiers: Tier[];
  /** Every field that existed when these settings were saved, so fields added later start switched on. */
  seen?: string[];
}

const KEY = 'academic-trivia.settings.v1';
// The fields that existed before `seen` was recorded (milestones 1 and 2).
const LEGACY_FIELDS = [
  'Arts and other fields', 'Chemistry and biology', 'Computer science', 'Geography', 'History',
  'Law', 'Literature', 'Mathematics', 'Philosophy', 'Physics',
];

export function resolveSettings(s: Settings | null, allFields: string[]): Settings {
  if (s && Array.isArray(s.fields) && Array.isArray(s.tiers)) {
    const seen = s.seen ?? LEGACY_FIELDS;
    const added = allFields.filter((f) => !seen.includes(f));
    const fields = [...s.fields.filter((f) => allFields.includes(f)), ...added];
    const tiers = s.tiers.filter((t): t is Tier => t === 1 || t === 2 || t === 3);
    if (fields.length && tiers.length) return { fields, tiers, seen: allFields };
  }
  return { fields: allFields, tiers: [1, 2, 3], seen: allFields };
}

export function loadSettings(allFields: string[]): Settings {
  let s: Settings | null = null;
  try {
    s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    /* storage unavailable or corrupt: use defaults */
  }
  return resolveSettings(s, allFields);
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}
