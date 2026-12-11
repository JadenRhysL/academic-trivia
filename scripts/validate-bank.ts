// Validates every question file. Exits 1 (failing the build) if any question is malformed.
// Usage: node scripts/validate-bank.ts [questions-dir]
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateQuestions } from '../src/game/validate.ts';

const dir = process.argv[2] ?? join(import.meta.dirname, '../src/data/questions');
const seen = new Set<string>();
const errs: string[] = [];
let count = 0;
for (const f of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  } catch (e) {
    errs.push(`${f}: not valid JSON (${(e as Error).message})`);
    continue;
  }
  if (Array.isArray(data)) count += data.length;
  errs.push(...validateQuestions(data, f, seen));
}
if (errs.length) {
  console.error(`Question bank has ${errs.length} problem${errs.length === 1 ? '' : 's'}:\n  ` + errs.join('\n  '));
  process.exit(1);
}
console.log(`Question bank OK: ${count} questions.`);
