// Checks question records against the schema. Used by scripts/validate-bank.ts on every build
// and by the unit tests. Keep imports to .ts files so Node can run it directly.
import { matchesFreeText, parseNumber } from './check.ts';

const FORMATS = ['multiple_choice', 'free_text', 'ordering', 'numeric'];
const REQUIRED = ['id', 'field', 'subfield', 'prompt', 'answer', 'explanation', 'source'] as const;

/** Returns a list of problems, each prefixed with the question id or position. Empty = valid. */
export function validateQuestions(records: unknown, file = 'bank', seen = new Set<string>()): string[] {
  const errs: string[] = [];
  if (!Array.isArray(records)) return [`${file}: must be a JSON array of questions`];
  records.forEach((r: any, i) => {
    const at = `${file}: ${typeof r?.id === 'string' ? r.id : `question #${i + 1}`}`;
    const bad = (msg: string) => errs.push(`${at}: ${msg}`);
    if (typeof r !== 'object' || r === null) return bad('not an object');
    for (const k of REQUIRED) if (typeof r[k] !== 'string' || !r[k].trim()) bad(`missing "${k}"`);
    if (typeof r.id === 'string') {
      if (seen.has(r.id)) bad('duplicate id');
      seen.add(r.id);
    }
    if (![1, 2, 3].includes(r.tier)) bad('"tier" must be 1, 2 or 3');
    if (!FORMATS.includes(r.format)) return bad(`"format" must be one of ${FORMATS.join(', ')}`);
    if (r.url !== undefined && !/^https?:\/\//.test(r.url)) bad('"url" must start with http');
    switch (r.format) {
      case 'multiple_choice':
        if (!Array.isArray(r.choices) || r.choices.length !== 4) bad('needs exactly 4 "choices"');
        else {
          if (!r.choices.includes(r.answer)) bad('"answer" is not one of the choices');
          if (new Set(r.choices).size !== 4) bad('choices must be different');
        }
        break;
      case 'free_text':
        if (!Array.isArray(r.accepted) || !r.accepted.length) bad('needs a non-empty "accepted" list');
        else if (typeof r.answer === 'string' && !matchesFreeText(r.answer, r.accepted))
          bad('"answer" would not be accepted by its own "accepted" list');
        break;
      case 'ordering':
        if (!Array.isArray(r.items) || r.items.length < 3 || r.items.length > 5) bad('needs 3 to 5 "items"');
        else if (new Set(r.items).size !== r.items.length) bad('items must be different');
        break;
      case 'numeric':
        if (typeof r.answer === 'string' && Number.isNaN(parseNumber(r.answer))) bad('"answer" is not a number');
        for (const k of ['tolerance', 'toleranceAbs'])
          if (r[k] !== undefined && !(typeof r[k] === 'number' && r[k] >= 0)) bad(`"${k}" must be a number ≥ 0`);
        break;
    }
  });
  return errs;
}
