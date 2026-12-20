import type { DigestResult } from './types';

/** Choices worth restoring when a folder is reopened. */
export interface SavedSettings {
  excludeText: string;
  includeText: string;
  forced: string[];
  presets: string[];
  useGitignore: boolean;
}

export interface HistoryItem {
  id?: number;
  name: string;
  createdAt: number;
  digest: DigestResult;
  settings: SavedSettings;
  handle?: FileSystemDirectoryHandle;
  githubUrl?: string;
}

const MAX_ITEMS = 10;
const STORE = 'digests';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('codecram', 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = work(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/** Newest first. */
export async function listHistory(): Promise<HistoryItem[]> {
  return (await run<HistoryItem[]>('readonly', (s) => s.getAll())).reverse();
}

/** Keeps one entry per folder name and the ten most recent overall. */
export async function saveToHistory(item: HistoryItem): Promise<void> {
  const old = await listHistory();
  await run('readwrite', (s) => s.add(item));
  const others = old.filter((o) => o.name !== item.name);
  const stale = [...old.filter((o) => o.name === item.name), ...others.slice(MAX_ITEMS - 1)];
  for (const o of stale) await removeFromHistory(o.id!);
}

export async function removeFromHistory(id: number): Promise<void> {
  await run('readwrite', (s) => s.delete(id));
}

export async function clearHistory(): Promise<void> {
  await run('readwrite', (s) => s.clear());
}
