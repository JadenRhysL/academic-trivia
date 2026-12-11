import { useMemo, useState } from 'react';
import { BANK } from '../game/bank';
import { TIER_NAMES } from '../game/labels';
import { DAY_MS, type ProgressData } from '../game/progress';
import { computeStats, longestStreak, pct, type Tally } from '../game/stats';
import type { DailyDay } from '../game/modes';
import type { Tier } from '../game/types';

const TIERS: Tier[] = [1, 2, 3];

function Pct({ t }: { t: Tally }) {
  const p = pct(t);
  return p === null ? <span className="na">–</span> : <>{p}%</>;
}

function Bar({ t }: { t: Tally }) {
  const p = pct(t);
  return (
    <span className="bar" aria-hidden>
      <span style={{ width: `${p ?? 0}%` }} />
    </span>
  );
}

interface Props {
  progress: ProgressData;
  dueCount: number;
  bestBlitz: number;
  history: DailyDay[];
  onBack: () => void;
}

function friendly(d: string) {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export default function Stats({ progress, dueCount, bestBlitz, history, onBack }: Props) {
  const [range, setRange] = useState<'all' | '30'>('all');
  const [open, setOpen] = useState<string | null>(null);
  const since = range === 'all' ? 0 : Date.now() - 30 * DAY_MS;
  const stats = useMemo(() => computeStats(progress.answers, BANK, since), [progress.answers, since]);
  const streak = useMemo(() => longestStreak(progress.answers), [progress.answers]);
  const days = useMemo(() => new Set(progress.answers.map((a) => new Date(a.at).toDateString())).size, [progress.answers]);

  return (
    <main className="page stats">
      <button className="link" onClick={onBack}>
        ← Back
      </button>
      <h1 className="page-title">Stats</h1>

      <dl className="figures">
        <div>
          <dt>Accuracy</dt>
          <dd>
            <Pct t={stats.overall} />
          </dd>
        </div>
        <div>
          <dt>Answered</dt>
          <dd>{stats.overall.answered.toLocaleString()}</dd>
        </div>
        <div>
          <dt>Longest streak</dt>
          <dd>{streak}</dd>
        </div>
        <div>
          <dt>Due for review</dt>
          <dd>{dueCount}</dd>
        </div>
        <div>
          <dt>Best blitz</dt>
          <dd>{bestBlitz.toLocaleString()}</dd>
        </div>
      </dl>
      <p className="hint">
        Days played: {days}. Longest streak counts correct answers in a row across rounds, all time. Skips count as
        misses.
      </p>

      {history.length > 0 && (
        <>
          <div className="section-head stats-head">
            <h2>Daily challenge</h2>
          </div>
          <ol className="daily-list">
            {history.slice(0, 14).map((d) => (
              <li key={d.date}>
                <span>{friendly(d.date)}</span>
                <span className="dots" aria-label={`${d.correct} of ${d.answered} correct`}>
                  {Array.from({ length: d.answered }, (_, k) => (
                    <span key={k} className={k < d.correct ? 'dot on' : 'dot'} />
                  ))}
                </span>
                <span className="num">{d.points.toLocaleString()} pts</span>
              </li>
            ))}
          </ol>
        </>
      )}

      <div className="section-head stats-head">
        <h2>By field</h2>
        <div className="seg" role="group" aria-label="Time range">
          <button aria-pressed={range === 'all'} onClick={() => setRange('all')}>
            All time
          </button>
          <button aria-pressed={range === '30'} onClick={() => setRange('30')}>
            Last 30 days
          </button>
        </div>
      </div>

      {stats.overall.answered === 0 ? (
        <p className="empty">{range === 'all' ? 'Play a round and your accuracy shows up here.' : 'Nothing answered in the last 30 days.'}</p>
      ) : (
        <table className="field-table">
          <thead>
            <tr>
              <th scope="col">Field</th>
              <th scope="col" className="num">
                Correct
              </th>
              {TIERS.map((t) => (
                <th key={t} scope="col" className="num tier-col" title={TIER_NAMES[t]}>
                  <span className="tier-dot" data-tier={t} aria-hidden /> {TIER_NAMES[t].slice(0, 3)}.
                </th>
              ))}
              <th scope="col" className="num">
                Answered
              </th>
            </tr>
          </thead>
          <tbody>
            <tr className="total">
              <th scope="row">All fields</th>
              <td className="num">
                <Bar t={stats.overall} />
                <Pct t={stats.overall} />
              </td>
              {TIERS.map((t) => (
                <td key={t} className="num tier-col">
                  <Pct t={stats.tiers[t]} />
                </td>
              ))}
              <td className="num">{stats.overall.answered}</td>
            </tr>
            {stats.fields.map((f) => (
              <FieldRows key={f.name} f={f} open={open === f.name} onToggle={() => setOpen(open === f.name ? null : f.name)} />
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}

function FieldRows({ f, open, onToggle }: { f: ReturnType<typeof computeStats>['fields'][number]; open: boolean; onToggle: () => void }) {
  return (
    <>
      <tr className={f.answered ? '' : 'unplayed'}>
        <th scope="row">
          <button className="row-toggle" aria-expanded={open} onClick={onToggle}>
            <span className="caret" aria-hidden>
              {open ? '▾' : '▸'}
            </span>
            {f.name}
          </button>
        </th>
        <td className="num">
          <Bar t={f} />
          <Pct t={f} />
        </td>
        {TIERS.map((t) => (
          <td key={t} className="num tier-col">
            <Pct t={f.tiers[t]} />
          </td>
        ))}
        <td className="num">{f.answered}</td>
      </tr>
      {open &&
        f.subfields.map((s) => (
          <tr key={s.name} className={`sub ${s.answered ? '' : 'unplayed'}`}>
            <th scope="row">{s.name}</th>
            <td className="num">
              <Bar t={s} />
              <Pct t={s} />
            </td>
            {TIERS.map((t) => (
              <td key={t} className="num tier-col">
                <Pct t={s.tiers[t]} />
              </td>
            ))}
            <td className="num">{s.answered}</td>
          </tr>
        ))}
    </>
  );
}
