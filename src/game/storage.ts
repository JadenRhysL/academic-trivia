// Keeps progress on this device: IndexedDB where available, otherwise localStorage, otherwise memory.
import type { AnswerRecord, ProgressData } from './progress';
import type { Flag } from './flags';

export interface ProgressStore {
  kind: 'indexeddb' | 'localstorage' | 'memory';
  load(): Promise<ProgressData>;
  putAnswer(a: AnswerRecord): Promise<number>;
  putFlags(f: Record<string, Flag>): Promise<void>;
  replace(d: ProgressData): Promise<void>;
}

const DB = 'academic-trivia';
const LS_KEY = 'academic-trivia.progress.v1';
const OLD_FLAGS = 'academic-trivia.flags.v1';

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((res, rej) => {
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
function done(tx: IDBTransaction): Promise<void> {
  return new Promise((res, rej) => {
    tx.oncomplete = () => res();
    tx.onerror = tx.onabort = () => rej(tx.error);
  });
}

async function openIdb(): Promise<IDBDatabase> {
  const open = indexedDB.open(DB, 1);
  open.onupgradeneeded = () => {
    const db = open.result;
    db.createObjectStore('answers', { keyPath: 'id', autoIncrement: true }).createIndex('at', 'at');
    db.createObjectStore('kv');
  };
  return Promise.race([
    req(open),
    new Promise<never>((_, rej) => setTimeout(() => rej(new Error('IndexedDB timed out')), 3000)),
  ]);
}

function idbStore(db: IDBDatabase): ProgressStore {
  return {
    kind: 'indexeddb',
    async load() {
      const tx = db.transaction(['answers', 'kv'], 'readonly');
      const [answers, flags] = await Promise.all([
        req(tx.objectStore('answers').getAll() as IDBRequest<AnswerRecord[]>),
        req(tx.objectStore('kv').get('flags') as IDBRequest<Record<string, Flag> | undefined>),
      ]);
      return { answers, flags: flags ?? {} };
    },
    async putAnswer(a) {
      const tx = db.transaction('answers', 'readwrite');
      const rec = { ...a };
      if (rec.id === undefined) delete rec.id;
      const id = await req(tx.objectStore('answers').put(rec));
      await done(tx);
      return id as number;
    },
    async putFlags(f) {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(f, 'flags');
      await done(tx);
    },
    async replace(d) {
      const tx = db.transaction(['answers', 'kv'], 'readwrite');
      const s = tx.objectStore('answers');
      s.clear();
      for (const { id: _id, ...a } of d.answers) s.add(a);
      tx.objectStore('kv').put(d.flags, 'flags');
      await done(tx);
    },
  };
}

function blobStore(kind: 'localstorage' | 'memory'): ProgressStore {
  let mem: ProgressData = { answers: [], flags: {} };
  const read = (): ProgressData => {
    if (kind === 'memory') return mem;
    try {
      return JSON.parse(localStorage.getItem(LS_KEY) ?? 'null') ?? { answers: [], flags: {} };
    } catch {
      return { answers: [], flags: {} };
    }
  };
  const write = (d: ProgressData) => {
    mem = d;
    if (kind === 'localstorage') localStorage.setItem(LS_KEY, JSON.stringify(d));
  };
  return {
    kind,
    async load() {
      return read();
    },
    async putAnswer(a) {
      const d = read();
      const id = a.id ?? d.answers.reduce((m, x) => Math.max(m, x.id ?? 0), 0) + 1;
      write({ ...d, answers: [...d.answers.filter((x) => x.id !== id), { ...a, id }] });
      return id;
    },
    async putFlags(flags) {
      write({ ...read(), flags });
    },
    async replace(d) {
      write({ answers: d.answers.map((a, i) => ({ ...a, id: i + 1 })), flags: d.flags });
    },
  };
}

/** Opens the best available store and moves flags kept by milestone 2 into it. */
export async function openStore(): Promise<ProgressStore> {
  let store: ProgressStore;
  try {
    store = idbStore(await openIdb());
    await store.load();
  } catch {
    try {
      localStorage.setItem(LS_KEY + '.probe', '1');
      localStorage.removeItem(LS_KEY + '.probe');
      store = blobStore('localstorage');
    } catch {
      store = blobStore('memory');
    }
  }
  try {
    const old = localStorage.getItem(OLD_FLAGS);
    if (old) {
      const d = await store.load();
      await store.putFlags({ ...JSON.parse(old), ...d.flags });
      localStorage.removeItem(OLD_FLAGS);
    }
  } catch {
    /* nothing to migrate */
  }
  return store;
}
