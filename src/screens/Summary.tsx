import { useEffect } from 'react';
import { TIER_NAMES } from '../game/labels';
import type { AnswerResult, RoundQuestion } from '../game/types';

interface Props {
  questions: RoundQuestion[];
  results: AnswerResult[];
  onAgain: () => void;
  againLabel: string;
  onHome: () => void;
  /** Optional line under the score, e.g. a new record. */
  note?: string;
  title?: string;
}

export default function Summary({ questions, results, onAgain, againLabel, onHome, note, title = 'Round complete' }: Props) {
  const score = results.reduce((s, r) => s + r.points, 0);
  const correct = results.filter((r) => r.correct).length;
  let best = 0;
  let run = 0;
  for (const r of results) best = Math.max(best, (run = r.correct ? run + 1 : 0));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('summary, button')) return;
      if (e.key === 'Enter') onAgain();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onAgain]);

  return (
    <main className="page summary">
      <p className="meta">{title}</p>
      <h1 className="score">{score.toLocaleString()} points</h1>
      <p className="lede">
        {correct} of {results.length} correct · best streak {best}
      </p>
      {note && <p className="record-note">{note}</p>}
      {results.some((r) => !r.correct) && (
        <p className="hint">Questions you missed come back in Review tomorrow.</p>
      )}

      <ol className="results">
        {questions.map(({ q }, i) => {
          const r = results[i];
          return (
            <li key={q.id} className={r.correct ? 'right' : 'wrong'}>
              <details>
                <summary>
                  <span className="mark" aria-label={r.correct ? 'correct' : 'missed'}>
                    {r.correct ? '✓' : '✕'}
                  </span>
                  <span className="q">
                    <span className="small">
                      {q.field} · {TIER_NAMES[q.tier]}
                    </span>
                    {q.prompt}
                  </span>
                  <span className="pts">{r.points ? `+${r.points}` : '0'}</span>
                </summary>
                <div className="detail">
                  <p>
                    <b>Your answer:</b> {r.given ?? 'Skipped'}
                    {r.overridden && ' (you marked it correct)'}
                    {!r.correct && (
                      <>
                        <br />
                        <b>Correct answer:</b> {q.answer}
                        {q.unit ? ` ${q.unit}` : ''}
                      </>
                    )}
                  </p>
                  <p>{q.explanation}</p>
                  <p className="source">
                    Source:{' '}
                    {q.url ? (
                      <a href={q.url} target="_blank" rel="noreferrer">
                        {q.source}
                      </a>
                    ) : (
                      q.source
                    )}
                  </p>
                </div>
              </details>
            </li>
          );
        })}
      </ol>

      <div className="actions">
        <button className="primary" onClick={onAgain}>
          {againLabel} <kbd>Enter</kbd>
        </button>
        <button className="ghost" onClick={onHome}>
          Home
        </button>
      </div>
    </main>
  );
}
