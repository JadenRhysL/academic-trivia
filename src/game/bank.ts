import type { Question } from './types';

// Every JSON file in data/questions is part of the bank. Adding a file or a
// question is a data change only: it appears on the next build.
const files = import.meta.glob<Question[]>('../data/questions/*.json', {
  eager: true,
  import: 'default',
});

export const BANK: Question[] = Object.values(files).flat();

/** Field names in a stable order, with question counts. */
export const FIELDS: { name: string; count: number }[] = (() => {
  const m = new Map<string, number>();
  for (const q of BANK) m.set(q.field, (m.get(q.field) ?? 0) + 1);
  return [...m].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name));
})();
