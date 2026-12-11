import { useEffect, useMemo, useState } from 'react';
import { BANK, FIELDS } from './game/bank';
import type { FlagReason } from './game/flags';
import { bestBlitz, blitzPool, buildDaily, buildDeepDive, dailyHistory, dailyStreak } from './game/modes';
import { mergeProgress, recentlyCorrect, type AnswerRecord, type Mode, type ProgressData } from './game/progress';
import { addDays, dueForReview, localDate, nextDue, reviewSchedule } from './game/review';
import { buildReviewRound, buildRound } from './game/round';
import { loadSettings, saveSettings, type Settings } from './game/settings';
import { openStore, type ProgressStore } from './game/storage';
import type { AnswerResult, RoundQuestion } from './game/types';
import Blitz from './screens/Blitz';
import Home from './screens/Home';
import Round from './screens/Round';
import SettingsScreen from './screens/Settings';
import StatsScreen from './screens/Stats';
import Summary from './screens/Summary';

const ROUND_LENGTH = 10;

/** What "play again" should start; resolved when clicked, so it uses current progress. */
type Again = { mode: 'mixed' } | { mode: 'review' } | { mode: 'blitz' } | { mode: 'deep'; field: string; sub: string | null };

type View =
  | { name: 'home' }
  | { name: 'settings' }
  | { name: 'stats' }
  | { name: 'round'; mode: Mode; questions: RoundQuestion[]; roundId: number; again: Again }
  | { name: 'blitz'; pool: RoundQuestion[]; roundId: number; best: number }
  | { name: 'summary'; mode: Mode; questions: RoundQuestion[]; results: AnswerResult[]; again: Again; note?: string };

export default function App() {
  const [settings, setSettings] = useState<Settings>(() => loadSettings(FIELDS.map((f) => f.name)));
  const [view, setView] = useState<View>({ name: 'home' });
  const [store, setStore] = useState<ProgressStore | null>(null);
  const [progress, setProgress] = useState<ProgressData>({ answers: [], flags: {} });
  const home = () => setView({ name: 'home' });

  useEffect(() => {
    openStore().then(async (s) => {
      setProgress(await s.load());
      setStore(s);
    });
  }, []);

  const today = localDate(Date.now());
  const schedule = useMemo(() => reviewSchedule(progress.answers), [progress.answers]);
  const flagged = useMemo(() => new Set(Object.keys(progress.flags)), [progress.flags]);
  const history = useMemo(() => dailyHistory(progress.answers), [progress.answers]);
  const best = useMemo(() => bestBlitz(progress.answers), [progress.answers]);
  const due = dueForReview(schedule, Date.now()).filter((id) => !flagged.has(id) && BANK.some((q) => q.id === id));
  const todayDaily = history.find((d) => d.date === today) ?? null;

  const update = (s: Settings) => {
    setSettings(s);
    saveSettings(s);
  };
  const play = (mode: Mode, questions: RoundQuestion[], again: Again) =>
    setView({ name: 'round', mode, questions, roundId: Date.now(), again });

  const startMixed = () => {
    const avoid = recentlyCorrect(progress.answers, Date.now());
    play('mixed', buildRound(BANK, { ...settings, exclude: flagged, avoid, count: ROUND_LENGTH }), { mode: 'mixed' });
  };
  const startReview = () => play('review', buildReviewRound(BANK, due, ROUND_LENGTH, flagged), { mode: 'review' });
  const startDeep = (field: string, sub: string | null) => {
    const avoid = recentlyCorrect(progress.answers, Date.now());
    play('deep', buildDeepDive(BANK, field, sub, ROUND_LENGTH, { exclude: flagged, avoid }), { mode: 'deep', field, sub });
  };
  const startDaily = () => {
    if (!todayDaily) play('daily', buildDaily(BANK, today), { mode: 'mixed' });
  };
  const startBlitz = () => {
    const avoid = recentlyCorrect(progress.answers, Date.now());
    setView({ name: 'blitz', roundId: Date.now(), best, pool: blitzPool(BANK, settings.fields, settings.tiers, flagged, avoid) });
  };

  const restart = (a: Again) =>
    a.mode === 'deep' ? startDeep(a.field, a.sub) : a.mode === 'review' && due.length ? startReview() : a.mode === 'blitz' ? startBlitz() : startMixed();

  const record = async (a: AnswerRecord): Promise<number> => {
    const id = store ? await store.putAnswer(a) : (a.id ?? Date.now() + Math.random());
    setProgress((p) => ({ ...p, answers: [...p.answers.filter((x) => x.id !== id), { ...a, id }] }));
    return id;
  };
  const flag = (id: string, reason: FlagReason | null) => {
    setProgress((p) => {
      const flags = { ...p.flags };
      if (reason) flags[id] = { reason, at: new Date().toISOString() };
      else delete flags[id];
      store?.putFlags(flags);
      return { ...p, flags };
    });
  };
  const importData = async (d: ProgressData) => {
    const merged = mergeProgress(progress, d);
    if (store) {
      await store.replace(merged);
      setProgress(await store.load());
    } else setProgress(merged);
  };

  switch (view.name) {
    case 'home':
      return (
        <Home
          settings={settings}
          flagged={flagged}
          dueCount={due.length}
          nextDue={nextDue(schedule, Date.now())}
          answered={progress.answers.length}
          bestBlitz={best}
          todayDaily={todayDaily}
          dailyStreak={dailyStreak(history, today, addDays)}
          onChange={update}
          onStart={startMixed}
          onReview={startReview}
          onDeep={startDeep}
          onBlitz={startBlitz}
          onDaily={startDaily}
          onStats={() => setView({ name: 'stats' })}
          onSettings={() => setView({ name: 'settings' })}
          roundLength={ROUND_LENGTH}
        />
      );
    case 'settings':
      return (
        <SettingsScreen
          progress={progress}
          storeKind={store?.kind ?? 'memory'}
          onUnflag={(id) => flag(id, null)}
          onImport={importData}
          onBack={home}
        />
      );
    case 'stats':
      return <StatsScreen progress={progress} dueCount={due.length} bestBlitz={best} history={history} onBack={home} />;
    case 'round':
      return (
        <Round
          key={view.roundId}
          mode={view.mode}
          roundId={view.roundId}
          questions={view.questions}
          flags={progress.flags}
          onFlag={flag}
          onRecord={record}
          onQuit={home}
          onFinish={(results) =>
            setView({
              name: 'summary',
              mode: view.mode,
              questions: view.questions,
              results,
              again: view.again,
            })
          }
        />
      );
    case 'blitz':
      return (
        <Blitz
          key={view.roundId}
          roundId={view.roundId}
          pool={view.pool}
          best={view.best}
          onRecord={record}
          onQuit={home}
          onFinish={(questions, results) => {
            const score = results.reduce((s, r) => s + r.points, 0);
            const note =
              score > view.best && view.best > 0
                ? `New best blitz score! Previous best ${view.best.toLocaleString()}.`
                : score > 0 && view.best === 0
                  ? 'First blitz on the board.'
                  : view.best > 0
                    ? `Best blitz score: ${view.best.toLocaleString()}.`
                    : undefined;
            setView({ name: 'summary', mode: 'blitz', questions, results, again: { mode: 'blitz' }, note });
          }}
        />
      );
    case 'summary': {
      const labels: Record<Mode, string> = {
        mixed: 'Play again',
        review: 'Review more',
        deep: 'Another deep dive',
        blitz: 'Blitz again',
        daily: 'Play a mixed round',
      };
      const titles: Record<Mode, string> = {
        mixed: 'Round complete',
        review: 'Review complete',
        deep: 'Deep dive complete',
        blitz: 'Time’s up',
        daily: 'Daily challenge complete',
      };
      const reviewDone = view.mode === 'review' && due.length === 0;
      return (
        <Summary
          title={titles[view.mode]}
          questions={view.questions}
          results={view.results}
          note={view.note ?? (view.mode === 'daily' ? 'Come back tomorrow for a new set.' : undefined)}
          onAgain={() => restart(reviewDone ? { mode: 'mixed' } : view.again)}
          againLabel={reviewDone ? 'Play a mixed round' : labels[view.mode]}
          onHome={home}
        />
      );
    }
  }
}
