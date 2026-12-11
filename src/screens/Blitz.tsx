import { useCallback, useEffect, useRef, useState } from 'react';
import { BLITZ_PENALTY_SECONDS, BLITZ_SECONDS } from '../game/modes';
import type { AnswerRecord } from '../game/progress';
import { pointsFor } from '../game/scoring';
import { TIER_NAMES } from '../game/labels';
import type { AnswerResult, RoundQuestion } from '../game/types';

interface Props {
  roundId: number;
  pool: RoundQuestion[];
  best: number;
  onRecord: (a: AnswerRecord) => Promise<number>;
  onFinish: (questions: RoundQuestion[], results: AnswerResult[]) => void;
  onQuit: () => void;
}

const FEEDBACK_MS = 650;

/** Timed blitz: multiple choice against a 3-minute clock. Pick with 1–4 or a click; a miss costs 5 seconds. */
export default function Blitz({ roundId, pool, best, onRecord, onFinish, onQuit }: Props) {
  const [i, setI] = useState(0);
  const [results, setResults] = useState<AnswerResult[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const deadline = useRef(Date.now() + BLITZ_SECONDS * 1000);
  const [left, setLeft] = useState(BLITZ_SECONDS * 1000);
  const [penalty, setPenalty] = useState(0); // bumps to replay the penalty flash
  const shownAt = useRef(Date.now());
  const done = useRef(false);

  const finish = useCallback(
    (rs: AnswerResult[]) => {
      if (done.current) return;
      done.current = true;
      onFinish(pool.slice(0, rs.length), rs);
    },
    [onFinish, pool],
  );

  useEffect(() => {
    const t = setInterval(() => {
      const l = deadline.current - Date.now();
      setLeft(Math.max(0, l));
      if (l <= 0) finish(results);
    }, 100);
    return () => clearInterval(t);
  }, [finish, results]);

  const current = pool[i];
  const streak = (() => {
    let s = 0;
    for (const r of results) s = r.correct ? s + 1 : 0;
    return s;
  })();
  const score = results.reduce((s, r) => s + r.points, 0);

  const answer = useCallback(
    (choice: string) => {
      if (picked !== null || done.current || !current) return;
      const { q } = current;
      const correct = choice === q.answer;
      const points = correct ? pointsFor(q.tier, q.format, streak) : 0;
      const now = Date.now();
      if (!correct) {
        deadline.current -= BLITZ_PENALTY_SECONDS * 1000;
        setPenalty((p) => p + 1);
      }
      const r: AnswerResult = { questionId: q.id, given: choice, correct, points, streakBefore: streak };
      const rs = [...results, r];
      setResults(rs);
      setPicked(choice);
      onRecord({ questionId: q.id, at: now, correct, skipped: false, timeMs: now - shownAt.current, mode: 'blitz', given: choice, points, roundId });
      setTimeout(() => {
        if (deadline.current - Date.now() <= 0 || i + 1 >= pool.length) return finish(rs);
        setI(i + 1);
        setPicked(null);
        shownAt.current = Date.now();
      }, FEEDBACK_MS);
    },
    [picked, current, streak, results, onRecord, roundId, i, pool.length, finish],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || !current) return;
      const n = Number(e.key);
      if (n >= 1 && n <= current.choices.length) answer(current.choices[n - 1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, answer]);

  if (!current) return null;
  const { q, choices } = current;
  const secs = Math.ceil(left / 1000);
  const frac = left / (BLITZ_SECONDS * 1000);
  return (
    <main className="page round blitz">
      <div className="round-bar">
        <button className="link" onClick={onQuit}>
          ← Quit
        </button>
        <div className="tally">
          <span>
            <b>{score.toLocaleString()}</b> pts
          </span>
          <span className={streak > 0 ? 'streak on' : 'streak'}>Streak {streak}</span>
          {best > 0 && <span>Best {best.toLocaleString()}</span>}
        </div>
      </div>
      <div className={`clock ${secs <= 15 ? 'low' : ''}`}>
        <div className="clock-bar">
          <div style={{ width: `${frac * 100}%` }} />
        </div>
        <span className="clock-time" aria-live="off">
          {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}
        </span>
        {penalty > 0 && (
          <span key={penalty} className="penalty" aria-hidden>
            −{BLITZ_PENALTY_SECONDS}s
          </span>
        )}
      </div>
      <p className="meta">
        <span>
          <b className="mode-tag">Timed blitz · </b>Question {i + 1}
        </span>
        <span>
          {q.field} · {q.subfield}
        </span>
        <span className="tier">
          <span className="tier-dot" data-tier={q.tier} aria-hidden />
          {TIER_NAMES[q.tier]}
        </span>
      </p>
      <h1 className="prompt">{q.prompt}</h1>
      <ol className="choices">
        {choices.map((c, idx) => {
          const state = picked === null ? '' : c === q.answer ? 'right' : c === picked ? 'wrong' : 'dim';
          return (
            <li key={c}>
              <button className={`choice ${state}`} disabled={picked !== null} onClick={() => answer(c)}>
                <kbd>{idx + 1}</kbd>
                <span>{c}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <p className="hint blitz-hint">Press 1–4 or tap to answer at once. A miss costs {BLITZ_PENALTY_SECONDS} seconds; there is no penalty to points.</p>
    </main>
  );
}
