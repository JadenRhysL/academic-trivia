import { useRef, useState } from 'react';
import { BANK } from '../game/bank';
import { TIER_NAMES } from '../game/labels';
import { exportProgress, parseExport, type ProgressData } from '../game/progress';

interface Props {
  progress: ProgressData;
  storeKind: 'indexeddb' | 'localstorage' | 'memory';
  onUnflag: (id: string) => void;
  onImport: (d: ProgressData) => Promise<void>;
  onBack: () => void;
}

export default function Settings({ progress, storeKind, onUnflag, onImport, onBack }: Props) {
  const flagged = Object.entries(progress.flags)
    .map(([id, f]) => ({ id, f, q: BANK.find((q) => q.id === id) }))
    .sort((a, b) => b.f.at.localeCompare(a.f.at));
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [paste, setPaste] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const json = () => exportProgress(progress);
  const download = () => {
    const url = URL.createObjectURL(new Blob([json()], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `academic-trivia-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json());
      setNote({ ok: true, text: 'Copied. Paste it into Import on your other device.' });
    } catch {
      setNote({ ok: false, text: 'Copying was blocked here. Use Download instead.' });
    }
  };
  const doImport = async (text: string) => {
    try {
      const d = parseExport(text);
      const before = progress.answers.length;
      await onImport(d);
      setPaste('');
      setNote({ ok: true, text: `Imported. ${d.answers.length} answers in the file; your log had ${before} before merging.` });
    } catch (e) {
      setNote({ ok: false, text: (e as Error).message });
    }
  };

  return (
    <main className="page settings">
      <button className="link" onClick={onBack}>
        ← Back
      </button>
      <h1 className="page-title">Settings</h1>

      <section aria-labelledby="progress-h">
        <h2 id="progress-h">Progress</h2>
        <p className="hint">
          {progress.answers.length.toLocaleString()} answers saved on this device
          {storeKind === 'indexeddb' ? '' : storeKind === 'localstorage' ? ' (in local storage)' : ' for this visit only: this browser won’t let the game save'}
          . Export them to move to another device; importing merges them with what is here, so nothing is lost.
        </p>
        <div className="actions tight">
          <button className="ghost" onClick={download}>
            Download export
          </button>
          <button className="ghost" onClick={copy}>
            Copy export
          </button>
          <button className="ghost" onClick={() => fileRef.current?.click()}>
            Import file…
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) await doImport(await f.text());
              e.target.value = '';
            }}
          />
        </div>
        <details className="paste">
          <summary>Or paste an export</summary>
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={4} placeholder='{"app":"academic-trivia",…}' />
          <button className="ghost" disabled={!paste.trim()} onClick={() => doImport(paste)}>
            Import pasted text
          </button>
        </details>
        {note && (
          <p className={`note ${note.ok ? 'ok' : 'bad'}`} role="status">
            {note.text}
          </p>
        )}
      </section>

      <section aria-labelledby="flagged-h">
        <h2 id="flagged-h">Flagged questions</h2>
        <p className="hint">
          Flagged questions are left out of rounds until you unflag them. Fix one by editing its record in
          src/data/questions, by id.
        </p>
        {flagged.length === 0 ? (
          <p className="empty">Nothing flagged. Use Flag on the answer screen when a question looks wrong or unclear.</p>
        ) : (
          <ul className="flag-list">
            {flagged.map(({ id, f, q }) => (
              <li key={id}>
                <div className="q">
                  <span className="small">
                    <code>{id}</code> · {f.reason === 'wrong' ? 'Answer key wrong' : 'Unclear'} ·{' '}
                    {new Date(f.at).toLocaleDateString()}
                    {q && ` · ${q.field} · ${TIER_NAMES[q.tier]}`}
                  </span>
                  {q ? q.prompt : 'This question is no longer in the bank.'}
                  {q && (
                    <span className="small">
                      Answer: {q.answer}
                      {q.unit ? ` ${q.unit}` : ''}
                    </span>
                  )}
                </div>
                <button className="ghost" onClick={() => onUnflag(id)}>
                  Unflag
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
