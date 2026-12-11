// The player's progress: an answer log plus flags. The review schedule, stats and records are all
// derived from the log, so merging two logs (import) always gives a consistent result.
import type { Flag } from './flags';

export type Mode = 'mixed' | 'review' | 'deep' | 'blitz' | 'daily';
export const MODES: Mode[] = ['mixed', 'review', 'deep', 'blitz', 'daily'];

export interface AnswerRecord {
  id?: number; // storage key
  questionId: string;
  at: number; // ms since epoch, when answered
  correct: boolean;
  skipped: boolean;
  overridden?: boolean;
  timeMs: number; // time from question shown to answer
  mode: Mode;
  given?: string | null;
  /** Points scored, including streak bonus. */
  points?: number;
  /** Start time of the round this answer belongs to; groups answers into rounds. */
  roundId?: number;
}

export interface ProgressData {
  answers: AnswerRecord[];
  flags: Record<string, Flag>;
}

export const DAY_MS = 86_400_000;
export const NO_REPEAT_DAYS = 30;

/** Questions answered correctly in the last 30 days: kept out of normal rounds while others remain. */
export function recentlyCorrect(answers: AnswerRecord[], now: number): Set<string> {
  const since = now - NO_REPEAT_DAYS * DAY_MS;
  return new Set(answers.filter((a) => a.correct && a.at >= since).map((a) => a.questionId));
}

// ---- Export / import ----

const APP = 'academic-trivia';

export function exportProgress(p: ProgressData, now = Date.now()): string {
  const answers = p.answers.map(({ id: _id, ...a }) => a);
  return JSON.stringify({ app: APP, version: 1, exportedAt: new Date(now).toISOString(), answers, flags: p.flags });
}

/** Parses an export file. Throws an Error with a readable message if it isn't one. */
export function parseExport(text: string): ProgressData {
  let d: any;
  try {
    d = JSON.parse(text);
  } catch {
    throw new Error('That isn’t valid JSON.');
  }
  if (d?.app !== APP || !Array.isArray(d.answers)) throw new Error('That isn’t an Academic Trivia progress file.');
  const answers: AnswerRecord[] = d.answers
    .filter((a: any) => typeof a?.questionId === 'string' && typeof a.at === 'number' && typeof a.correct === 'boolean')
    .map((a: any) => ({
      questionId: a.questionId,
      at: a.at,
      correct: a.correct,
      skipped: !!a.skipped,
      overridden: a.overridden ? true : undefined,
      timeMs: typeof a.timeMs === 'number' ? a.timeMs : 0,
      mode: MODES.includes(a.mode) ? a.mode : 'mixed',
      given: typeof a.given === 'string' ? a.given : null,
      points: typeof a.points === 'number' ? a.points : undefined,
      roundId: typeof a.roundId === 'number' ? a.roundId : undefined,
    }));
  const flags: ProgressData['flags'] = {};
  for (const [id, f] of Object.entries<any>(d.flags ?? {}))
    if ((f?.reason === 'wrong' || f?.reason === 'unclear') && typeof f.at === 'string') flags[id] = { reason: f.reason, at: f.at };
  return { answers, flags };
}

/** Union of two progress sets: answers deduplicated by question and time, the newer flag wins. */
export function mergeProgress(a: ProgressData, b: ProgressData): ProgressData {
  const seen = new Map<string, AnswerRecord>();
  for (const r of [...a.answers, ...b.answers]) {
    const k = `${r.questionId}|${r.at}`;
    if (!seen.has(k)) seen.set(k, r);
  }
  const flags = { ...a.flags };
  for (const [id, f] of Object.entries(b.flags)) if (!flags[id] || flags[id].at < f.at) flags[id] = f;
  const answers = [...seen.values()].map(({ id: _id, ...r }) => r).sort((x, y) => x.at - y.at);
  return { answers, flags };
}
