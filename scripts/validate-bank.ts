// Validates every question file. Exits 1 (failing the build) if any question is malformed.
// Usage: node scripts/validate-bank.ts [questions-dir]
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { longestAnswerShare, MAX_LONGEST_ANSWER_SHARE, validateQuestions } from '../src/game/validate.ts';

const dir = process.argv[2] ?? join(import.meta.dirname, '../src/data/questions');
const seen = new Set<string>();
const errs: string[] = [];
let count = 0;
const all: unknown[] = [];
for (const f of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  } catch (e) {
    errs.push(`${f}: not valid JSON (${(e as Error).message})`);
    continue;
  }
  if (Array.isArray(data)) {
    count += data.length;
    all.push(...data);
  }
  errs.push(...validateQuestions(data, f, seen));
}
const share = longestAnswerShare(all);
if (share > MAX_LONGEST_ANSWER_SHARE)
  errs.push(
    `the correct answer is the longest choice in ${Math.round(share * 100)}% of multiple-choice questions ` +
      `(limit ${MAX_LONGEST_ANSWER_SHARE * 100}%); lengthen some wrong choices`,
  );
if (errs.length) {
  console.error(`Question bank has ${errs.length} problem${errs.length === 1 ? '' : 's'}:\n  ` + errs.join('\n  '));
  process.exit(1);
}
console.log(`Question bank OK: ${count} questions (answer is the longest choice in ${Math.round(share * 100)}%).`);
