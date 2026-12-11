import { useEffect, useState } from 'react';
import { BANK, FIELDS } from '../game/bank';
import { DAILY_COUNT, BLITZ_SECONDS, type DailyDay } from '../game/modes';
import { useInstallPrompt } from '../pwa';
import { TIER_NAMES } from '../game/labels';
import { eligible } from '../game/round';
import type { Settings } from '../game/settings';
import type { Tier } from '../game/types';

interface Props {
  settings: Settings;
  flagged: Set<string>;
  dueCount: number;
  nextDue: string | null;
  answered: number;
  bestBlitz: number;
  todayDaily: DailyDay | null;
  dailyStreak: number;
  onDeep: (field: string, subfield: string | null) => void;
  onBlitz: () => void;
  onDaily: () => void;
  onChange: (s: Settings) => void;
  onStart: () => void;
  onReview: () => void;
  onStats: () => void;
  onSettings: () => void;
  roundLength: number;
}

const toggle = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);

function friendlyDate(d: string): string {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export default function Home(props: Props) {
  const { settings, flagged, dueCount, nextDue, answered, onChange, onStart, onReview, onStats, onSettings, roundLength } = props;
  const { bestBlitz, todayDaily, dailyStreak, onDeep, onBlitz, onDaily } = props;
  const { fields, tiers } = settings;
  const [deepField, setDeepField] = useState(FIELDS[0].name);
  const [deepSub, setDeepSub] = useState('');
  const subfields = [...new Set(BANK.filter((q) => q.field === deepField).map((q) => q.subfield))].sort();
  const subCount = (sub: string) => BANK.filter((q) => q.field === deepField && q.subfield === sub).length;
  const blitzCount = BANK.filter(
    (q) => q.format === 'multiple_choice' && fields.includes(q.field) && tiers.includes(q.tier) && !flagged.has(q.id),
  ).length;
  const install = useInstallPrompt();
  const available = eligible(BANK, { fields, tiers, exclude: flagged }).length;
  const n = Math.min(available, roundLength);
  const canStart = n > 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLButtonElement || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLSelectElement) return;
      const k = e.key.toLowerCase();
      if (k === 'enter' && canStart) onStart();
      else if (k === 'r' && dueCount) onReview();
      else if (k === 'b' && blitzCount) onBlitz();
      else if (k === 'd' && !todayDaily) onDaily();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canStart, onStart, dueCount, onReview, blitzCount, onBlitz, todayDaily, onDaily]);

  return (
    <main className="page home">
      <header className="masthead">
        <div className="title-row">
          <h1>Academic Trivia</h1>
          <nav className="quiet-actions">
            {install && (
              <button className="link" onClick={install}>
                Install app
              </button>
            )}
            <button className="link" onClick={onStats}>
              Stats
            </button>
            <button className="link" onClick={onSettings}>
              Settings{flagged.size ? ` · ${flagged.size} flagged` : ''}
            </button>
          </nav>
        </div>
        <p className="lede">
          {BANK.length} hard questions from {FIELDS.length} fields. Ten per round, mostly multiple choice, with some
          to type, order or estimate, and an explanation after every answer.
        </p>
      </header>

      <section className={`review-card ${dueCount ? 'due' : ''}`} aria-labelledby="review-h">
        <div>
          <h2 id="review-h">Review</h2>
          <p className="hint">
            {dueCount
              ? `${dueCount} missed question${dueCount === 1 ? ' is' : 's are'} due for another try.`
              : nextDue
                ? `Nothing due today. Next review: ${friendlyDate(nextDue)}.`
                : answered
                  ? 'Nothing to review. Questions you miss come back after 1, 3, 7 and 21 days.'
                  : 'Questions you miss come back here after 1, 3, 7 and 21 days.'}
          </p>
        </div>
        <button className={dueCount ? 'primary' : 'ghost'} disabled={!dueCount} onClick={onReview}>
          Review{dueCount ? ` ${Math.min(dueCount, roundLength)}` : ''} <kbd>R</kbd>
        </button>
      </section>

      <section aria-labelledby="fields-h">
        <div className="section-head">
          <h2 id="fields-h">Fields</h2>
          <div className="quiet-actions">
            <button className="link" onClick={() => onChange({ ...settings, fields: FIELDS.map((f) => f.name) })}>
              All
            </button>
            <button className="link" onClick={() => onChange({ ...settings, fields: [] })}>
              None
            </button>
          </div>
        </div>
        <div className="chips">
          {FIELDS.map((f) => (
            <button
              key={f.name}
              className="chip"
              aria-pressed={fields.includes(f.name)}
              onClick={() => onChange({ ...settings, fields: toggle(fields, f.name) })}
            >
              <span>{f.name}</span>
              <span className="count">{f.count}</span>
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="tiers-h">
        <h2 id="tiers-h">Difficulty</h2>
        <div className="chips tiers">
          {([1, 2, 3] as Tier[]).map((t) => (
            <button
              key={t}
              className="chip"
              aria-pressed={tiers.includes(t)}
              onClick={() => onChange({ ...settings, tiers: toggle(tiers, t).sort() as Tier[] })}
            >
              <span className="tier-dot" data-tier={t} aria-hidden />
              <span>{TIER_NAMES[t]}</span>
            </button>
          ))}
        </div>
        <p className="hint">
          With all three on, a round is about 40% undergraduate, 40% advanced and 20% expert. Questions you got right
          in the last 30 days are held back until the rest run out.
        </p>
      </section>

      <div className="start-row">
        <button className="primary" disabled={!canStart} onClick={onStart}>
          Start mixed round
        </button>
        <span className="hint">
          {canStart
            ? `${n} question${n === 1 ? '' : 's'}${n < roundLength ? ' (all that match)' : ''} · press Enter`
            : 'Pick at least one field and one difficulty.'}
        </span>
      </div>

      <section className="modes" aria-labelledby="modes-h">
        <h2 id="modes-h">More ways to play</h2>
        <div className="mode-grid">
          <div className="mode-card">
            <h3>Daily challenge</h3>
            <p className="hint">
              The same {DAILY_COUNT} questions for everyone today, from five fields. One attempt.
              {dailyStreak > 1 ? ` You're on a ${dailyStreak}-day streak.` : ''}
            </p>
            {todayDaily ? (
              <p className="done">
                Done today: {todayDaily.correct} of {todayDaily.answered} · {todayDaily.points.toLocaleString()} pts
              </p>
            ) : (
              <button className="ghost" onClick={onDaily}>
                Play today's <kbd>D</kbd>
              </button>
            )}
          </div>

          <div className="mode-card">
            <h3>Timed blitz</h3>
            <p className="hint">
              As many multiple-choice questions as you can in {BLITZ_SECONDS / 60} minutes, from your fields and
              difficulties above. {bestBlitz ? `Best: ${bestBlitz.toLocaleString()} pts.` : ''}
            </p>
            <button className="ghost" disabled={!blitzCount} onClick={onBlitz}>
              Start blitz <kbd>B</kbd>
            </button>
          </div>

          <div className="mode-card">
            <h3>Subject deep dive</h3>
            <p className="hint">Ten questions from one field or subfield, getting harder as you go.</p>
            <div className="deep-pick">
              <label>
                <span className="sr">Field</span>
                <select
                  value={deepField}
                  onChange={(e) => {
                    setDeepField(e.target.value);
                    setDeepSub('');
                  }}
                >
                  {FIELDS.map((f) => (
                    <option key={f.name}>{f.name}</option>
                  ))}
                </select>
              </label>
              <label>
                <span className="sr">Subfield</span>
                <select value={deepSub} onChange={(e) => setDeepSub(e.target.value)}>
                  <option value="">All subfields</option>
                  {subfields.map((s) => (
                    <option key={s} value={s}>
                      {s} ({subCount(s)})
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button className="ghost" onClick={() => onDeep(deepField, deepSub || null)}>
              Start deep dive
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
