import { useCallback, useEffect, useRef, useState } from 'react';
import { matchesFreeText, matchesNumeric, matchesOrdering, parseNumber } from '../game/check';
import type { Flag, FlagReason } from '../game/flags';
import type { AnswerRecord, Mode } from '../game/progress';
import { FORMAT_NAMES, TIER_NAMES, toleranceText } from '../game/labels';
import { pointsFor, streakBonus } from '../game/scoring';
import type { AnswerResult, Question, RoundQuestion } from '../game/types';

const MODE_TAGS: Partial<Record<Mode, string>> = { review: 'Review', deep: 'Deep dive', daily: 'Daily challenge' };

interface Props {
  mode: Mode;
  roundId: number;
  questions: RoundQuestion[];
  flags: Record<string, Flag>;
  onFlag: (id: string, reason: FlagReason | null) => void;
  /** Saves an answer (or an update to one, when `id` is set); resolves to its storage id. */
  onRecord: (a: AnswerRecord) => Promise<number>;
  onFinish: (results: AnswerResult[]) => void;
  onQuit: () => void;
}

const typing = (e: KeyboardEvent) =>
  e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;

export default function Round({ mode, roundId, questions, flags, onFlag, onRecord, onFinish, onQuit }: Props) {
  const [i, setI] = useState(0);
  const [results, setResults] = useState<AnswerResult[]>([]);
  // Per-question input state
  const [selected, setSelected] = useState<number | null>(null); // MC choice, or ordering item being moved
  const [text, setText] = useState('');
  const [order, setOrder] = useState<string[]>(questions[0].items);
  const [flagOpen, setFlagOpen] = useState(false);
  const shownAt = useRef(Date.now());
  const saved = useRef<AnswerRecord[]>([]);

  const current = questions[i];
  const { q, choices } = current;
  const result = results[i];
  const streak = streakAfter(results.slice(0, i));
  const score = results.reduce((s, r) => s + r.points, 0);
  const last = i === questions.length - 1;
  const ready = q.format === 'multiple_choice' ? selected !== null : q.format === 'ordering' ? true : text.trim() !== '';

  const record = useCallback(
    (given: string | null, correct: boolean) => {
      const points = correct ? pointsFor(q.tier, q.format, streak) : 0;
      setResults((rs) => [...rs.slice(0, i), { questionId: q.id, given, correct, points, streakBefore: streak }]);
      const now = Date.now();
      const rec: AnswerRecord = { questionId: q.id, at: now, correct, skipped: given === null, timeMs: now - shownAt.current, mode, given, points, roundId };
      saved.current[i] = rec;
      onRecord(rec).then((id) => (saved.current[i] = { ...saved.current[i], id }));
    },
    [q, i, streak, mode, roundId, onRecord],
  );

  const submit = useCallback(() => {
    if (result || !ready) return;
    switch (q.format) {
      case 'multiple_choice':
        return record(choices[selected!], choices[selected!] === q.answer);
      case 'free_text':
        return record(text.trim(), matchesFreeText(text, q.accepted ?? [q.answer]));
      case 'numeric':
        return record(text.trim(), matchesNumeric(text, parseNumber(q.answer), q.tolerance, q.toleranceAbs));
      case 'ordering':
        return record(order.join(' → '), matchesOrdering(order, q.items ?? []));
    }
  }, [result, ready, q, choices, selected, text, order, record]);

  const skip = useCallback(() => !result && record(null, false), [result, record]);

  const override = () => {
    if (!result || result.correct || result.given === null) return;
    const points = pointsFor(q.tier, q.format, result.streakBefore);
    const rec = { ...saved.current[i], correct: true, overridden: true, points };
    saved.current[i] = rec;
    if (rec.id !== undefined) onRecord(rec);
    setResults((rs) => rs.map((r, k) => (k === i ? { ...r, correct: true, points, overridden: true } : r)));
  };

  const flag = (reason: FlagReason | null) => {
    onFlag(q.id, reason);
    setFlagOpen(false);
  };

  const next = useCallback(() => {
    if (!result) return;
    if (last) return onFinish(results);
    setI(i + 1);
    setSelected(null);
    setText('');
    setOrder(questions[i + 1].items);
    setFlagOpen(false);
    shownAt.current = Date.now();
  }, [result, last, results, i, onFinish, questions]);

  const move = useCallback((from: number, to: number) => {
    setOrder((o) => {
      if (to < 0 || to >= o.length) return o;
      const n = o.slice();
      const [x] = n.splice(from, 1);
      n.splice(to, 0, x);
      return n;
    });
    setSelected(to >= 0 && to < order.length ? to : from);
  }, [order.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (!result) {
        if (k === 'enter') {
          // Always prevent the default: otherwise the keypress lands on the freshly focused Next button.
          e.preventDefault();
          return submit();
        }
        if (typing(e)) return;
        const n = Number(k);
        if (q.format === 'multiple_choice' && n >= 1 && n <= choices.length) setSelected(n - 1);
        else if (q.format === 'ordering' && n >= 1 && n <= order.length) setSelected(n - 1);
        else if (q.format === 'ordering' && selected !== null && (k === 'arrowup' || k === 'arrowdown')) {
          e.preventDefault();
          move(selected, selected + (k === 'arrowup' ? -1 : 1));
        } else if (k === 's') skip();
      } else {
        if (k === 'n' || k === 'enter') {
          e.preventDefault();
          next();
        } else if (k === 'f') setFlagOpen((o) => !o);
        else if (k === 'm') override();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <main className="page round">
      <div className="round-bar">
        <button className="link" onClick={onQuit}>
          ← Quit
        </button>
        <div className="tally">
          <span>
            <b>{score.toLocaleString()}</b> pts
          </span>
          <span className={streakAfter(results) > 0 ? 'streak on' : 'streak'}>Streak {streakAfter(results)}</span>
        </div>
      </div>
      <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={results.length}>
        <div style={{ width: `${(results.length / questions.length) * 100}%` }} />
      </div>

      <p className="meta">
        <span>
          {MODE_TAGS[mode] && <b className="mode-tag">{MODE_TAGS[mode]} · </b>}
          {i + 1} of {questions.length}
        </span>
        <span>
          {q.field} · {q.subfield}
        </span>
        <span className="tier">
          <span className="tier-dot" data-tier={q.tier} aria-hidden />
          {TIER_NAMES[q.tier]}
        </span>
        {q.format !== 'multiple_choice' && <span className="format">{FORMAT_NAMES[q.format]} · 1.5× points</span>}
      </p>

      <h1 className="prompt">{q.prompt}</h1>

      {q.format === 'multiple_choice' && (
        <ol className="choices">
          {choices.map((c, idx) => {
            let state = '';
            if (result) state = c === q.answer ? 'right' : c === result.given ? 'wrong' : 'dim';
            else if (selected === idx) state = 'selected';
            return (
              <li key={c}>
                <button
                  className={`choice ${state}`}
                  disabled={!!result}
                  aria-pressed={selected === idx}
                  onClick={() => setSelected(idx)}
                  onDoubleClick={() => record(c, c === q.answer)}
                >
                  <kbd>{idx + 1}</kbd>
                  <span>{c}</span>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {(q.format === 'free_text' || q.format === 'numeric') && (
        <TextAnswer q={q} value={text} onChange={setText} result={result} />
      )}

      {q.format === 'ordering' && (
        <Ordering q={q} order={order} selected={selected} onSelect={setSelected} onMove={move} result={result} />
      )}

      {!result ? (
        <div className="actions">
          <button className="primary" disabled={!ready} onClick={submit}>
            Submit <kbd>Enter</kbd>
          </button>
          <button className="ghost" onClick={skip}>
            Skip <kbd>S</kbd>
          </button>
        </div>
      ) : (
        <section className="reveal" aria-live="polite">
          <p className={`verdict ${result.correct ? 'right' : 'wrong'}`}>
            {result.correct
              ? `${result.overridden ? 'Marked correct' : 'Correct'}, +${result.points}${result.streakBefore ? ` (streak bonus ${Math.round(streakBonus(result.streakBefore) * 100)}%)` : ''}`
              : result.given === null
                ? 'Skipped'
                : 'Not quite'}
            {!result.correct && q.format !== 'multiple_choice' && q.format !== 'ordering' && (
              <span className="answer-was">
                {' '}
                · The answer is {q.answer}
                {q.unit ? ` ${q.unit}` : ''}
                {q.format === 'numeric' && toleranceText(q)}
              </span>
            )}
            {!result.correct && q.format === 'multiple_choice' && <span className="answer-was"> · The answer is {q.answer}</span>}
          </p>
          <p className="explanation">{q.explanation}</p>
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
          <div className="actions">
            <button className="primary" onClick={next} autoFocus>
              {last ? 'See results' : 'Next'} <kbd>N</kbd>
            </button>
            {q.format === 'free_text' && !result.correct && result.given !== null && (
              <button className="ghost" onClick={override}>
                I was right, mark as correct <kbd>M</kbd>
              </button>
            )}
            {flags[q.id] ? (
              <button className="ghost flagged" onClick={() => flag(null)}>
                Flagged as {flags[q.id].reason === 'wrong' ? 'wrong' : 'unclear'} · Undo
              </button>
            ) : (
              <button className="ghost" aria-expanded={flagOpen} onClick={() => setFlagOpen((o) => !o)}>
                Flag <kbd>F</kbd>
              </button>
            )}
          </div>
          {flagOpen && !flags[q.id] && (
            <div className="flag-menu">
              <span className="hint">What's the problem? Flagged questions stop appearing until you unflag them in Settings.</span>
              <div className="actions tight">
                <button className="ghost" onClick={() => flag('wrong')}>
                  The answer key is wrong
                </button>
                <button className="ghost" onClick={() => flag('unclear')}>
                  The question is unclear
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </main>
  );
}

function TextAnswer(props: { q: Question; value: string; onChange: (s: string) => void; result?: AnswerResult }) {
  const { q, value, onChange, result } = props;
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!result) ref.current?.focus();
  }, [q.id, result]);
  const numeric = q.format === 'numeric';
  const invalid = numeric && value.trim() !== '' && Number.isNaN(parseNumber(value));
  const state = result ? (result.correct ? 'right' : result.given === null ? '' : 'wrong') : '';
  return (
    <div className="text-answer">
      <div className={`input-row ${state}`}>
        <input
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={!!result}
          inputMode={numeric ? 'decimal' : 'text'}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder={numeric ? 'Type a number' : 'Type your answer'}
          aria-label="Your answer"
          aria-invalid={invalid}
        />
        {q.unit && <span className="unit">{q.unit}</span>}
      </div>
      <p className="hint">
        {invalid
          ? 'That doesn’t read as a number.'
          : numeric
            ? toleranceText(q)
              ? `Answers within ${toleranceText(q).replace(/^ \(|\)$/g, '')} count.`
              : 'Give the exact number.'
            : 'Spelling, capitals and accents are forgiven; one typo is allowed in longer answers.'}
      </p>
    </div>
  );
}

function Ordering(props: {
  q: Question;
  order: string[];
  selected: number | null;
  onSelect: (i: number | null) => void;
  onMove: (from: number, to: number) => void;
  result?: AnswerResult;
}) {
  const { q, order, selected, onSelect, onMove, result } = props;
  const [drag, setDrag] = useState<number | null>(null);
  const correct = q.items ?? [];
  const shown = result?.given ? result.given.split(' → ') : order;
  return (
    <div className="ordering">
      {!result && <p className="hint">Drag the items, or pick one with its number and move it with ↑ ↓.</p>}
      <ol className="order-list">
        {shown.map((item, idx) => {
          const state = result ? (result.given === null ? '' : item === correct[idx] ? 'right' : 'wrong') : selected === idx ? 'selected' : '';
          return (
            <li
              key={item}
              className={`order-item ${state} ${drag === idx ? 'dragging' : ''}`}
              draggable={!result}
              onDragStart={(e) => {
                setDrag(idx);
                e.dataTransfer.effectAllowed = 'move';
              }}
              onDragOver={(e) => {
                if (drag === null || drag === idx) return;
                e.preventDefault();
                onMove(drag, idx);
                setDrag(idx);
              }}
              onDragEnd={() => setDrag(null)}
              onClick={() => !result && onSelect(selected === idx ? null : idx)}
            >
              <kbd>{idx + 1}</kbd>
              <span className="grip" aria-hidden>
                ⋮⋮
              </span>
              <span className="label">{item}</span>
              {!result && (
                <span className="movers">
                  <button aria-label={`Move ${item} up`} disabled={idx === 0} onClick={(e) => (e.stopPropagation(), onMove(idx, idx - 1))}>
                    ↑
                  </button>
                  <button aria-label={`Move ${item} down`} disabled={idx === shown.length - 1} onClick={(e) => (e.stopPropagation(), onMove(idx, idx + 1))}>
                    ↓
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {result && !result.correct && (
        <div className="correct-order">
          <p className="hint">Correct order</p>
          <ol>
            {correct.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

function streakAfter(results: AnswerResult[]): number {
  let s = 0;
  for (const r of results) s = r.correct ? s + 1 : 0;
  return s;
}
