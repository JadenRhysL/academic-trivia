import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { answerStandsOut, longestAnswerShare, validateQuestions } from './validate';

const good = {
  id: 'x-1', field: 'F', subfield: 'S', tier: 1, format: 'multiple_choice', prompt: 'P?',
  choices: ['a', 'b', 'c', 'd'], answer: 'a', explanation: 'E.', source: 'Src',
};

describe('validateQuestions', () => {
  it('accepts a good record', () => {
    expect(validateQuestions([good])).toEqual([]);
  });
  it('catches common mistakes', () => {
    const errs = validateQuestions([
      { ...good, answer: 'z' },
      { ...good, id: 'x-2', tier: 4 },
      { ...good, id: 'x-1' },
      { ...good, id: 'x-3', explanation: '' },
      { ...good, id: 'x-4', format: 'free_text', choices: undefined, answer: 'Spinoza', accepted: ['Kant'] },
      { ...good, id: 'x-5', format: 'ordering', items: ['a', 'b'] },
      { ...good, id: 'x-6', format: 'numeric', answer: 'twelve' },
    ]);
    expect(errs.join('\n')).toMatch(/x-1: "answer" is not one of the choices/);
    expect(errs.join('\n')).toMatch(/x-2: "tier"/);
    expect(errs.join('\n')).toMatch(/x-1: duplicate id/);
    expect(errs.join('\n')).toMatch(/x-3: missing "explanation"/);
    expect(errs.join('\n')).toMatch(/x-4: "answer" would not be accepted/);
    expect(errs.join('\n')).toMatch(/x-5: needs 3 to 5/);
    expect(errs.join('\n')).toMatch(/x-6: "answer" is not a number/);
  });
});

describe('answer length tells', () => {
  it('flags an answer much longer than every wrong choice', () => {
    const choices = ['A long and very specific correct answer', 'Short', 'Brief', 'Tiny'];
    expect(answerStandsOut(choices[0], choices)).toBe(true);
    expect(validateQuestions([{ ...good, choices, answer: choices[0] }]).join('\n')).toMatch(/gives it away/);
  });
  it('allows answers of similar length', () => {
    const choices = ['Exposition, development, recapitulation', 'Introduction, theme and variations, finale', 'Prelude, fugue, coda', 'Statement, episode, return'];
    expect(answerStandsOut(choices[0], choices)).toBe(false);
  });
  it('measures how often the answer is the longest choice', () => {
    const q = (answer: string, ...rest: string[]) => ({ format: 'multiple_choice', answer, choices: [answer, ...rest] });
    expect(longestAnswerShare([q('aaaa', 'b', 'c', 'd'), q('a', 'bbbb', 'c', 'd')])).toBe(0.5);
  });
});

describe('validate-bank script', () => {
  const script = join(import.meta.dirname, '../../scripts/validate-bank.ts');
  it('passes on the real bank', () => {
    expect(execFileSync('node', [script], { encoding: 'utf8' })).toMatch(/Question bank OK/);
  });
  it('exits non-zero on a bad question file', () => {
    const dir = mkdtempSync(join(tmpdir(), 'bank-'));
    writeFileSync(join(dir, 'bad.json'), JSON.stringify([{ ...good, answer: 'nope' }]));
    expect(() => execFileSync('node', [script, dir], { stdio: 'pipe' })).toThrow(/not one of the choices/);
  });
});
