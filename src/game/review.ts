// Spaced review. A missed (or skipped) question is due again 1 day later. Each correct answer on or
// after its due day pushes it to 3, then 7, then 21 days; one more correct answer retires it.
// A miss at any point resets it to 1 day. Days are local calendar days.
import type { AnswerRecord } from './progress';

export const INTERVALS = [1, 3, 7, 21];

export interface ReviewItem {
  step: number; // index into INTERVALS
  due: string; // local date, YYYY-MM-DD
}

const pad = (n: number) => String(n).padStart(2, '0');

export function localDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(y, m - 1, d + n);
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
}

/** Replays the answer log, oldest first, into a review schedule keyed by question id. */
export function reviewSchedule(answers: AnswerRecord[]): Map<string, ReviewItem> {
  const s = new Map<string, ReviewItem>();
  for (const a of [...answers].sort((x, y) => x.at - y.at)) {
    const day = localDate(a.at);
    const cur = s.get(a.questionId);
    if (!a.correct) s.set(a.questionId, { step: 0, due: addDays(day, INTERVALS[0]) });
    else if (cur && day >= cur.due) {
      const step = cur.step + 1;
      if (step >= INTERVALS.length) s.delete(a.questionId);
      else s.set(a.questionId, { step, due: addDays(day, INTERVALS[step]) });
    }
  }
  return s;
}

/** Question ids due for review on `now`'s day, most overdue first. */
export function dueForReview(schedule: Map<string, ReviewItem>, now: number): string[] {
  const today = localDate(now);
  return [...schedule]
    .filter(([, r]) => r.due <= today)
    .sort((a, b) => a[1].due.localeCompare(b[1].due))
    .map(([id]) => id);
}

/** The earliest upcoming due date, if nothing is due today. */
export function nextDue(schedule: Map<string, ReviewItem>, now: number): string | null {
  const today = localDate(now);
  const later = [...schedule.values()].map((r) => r.due).filter((d) => d > today).sort();
  return later[0] ?? null;
}
