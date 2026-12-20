import type { DigestOptions, DigestResult, FileEntry, FileInfo, Progress } from './types';
import type { WorkerRequest, WorkerResponse } from './worker/protocol';

type Pending = { resolve: (v: never) => void; reject: (e: Error) => void; onProgress?: Progress };
type NewRequest = WorkerRequest extends infer R ? (R extends WorkerRequest ? Omit<R, 'id'> : never) : never;

const pending = new Map<number, Pending>();
let worker: Worker | null = null;
let broken = false;
let nextId = 1;

/** A worker that fails to load or crashes sends no reply, so everything waiting on it must be released here. */
function fail(reason: string) {
  broken = true;
  worker?.terminate();
  worker = null;
  const waiting = [...pending.values()];
  pending.clear();
  waiting.forEach((p) => p.reject(new Error(reason)));
}

function getWorker(): Worker {
  if (broken || typeof Worker === 'undefined') throw new Error('worker unavailable');
  if (worker) return worker;
  worker = new Worker(new URL('./worker/digest.worker.ts', import.meta.url));
  worker.addEventListener('error', (e) => fail(e.message || 'worker failed'));
  worker.addEventListener('messageerror', () => fail('worker message failed'));
  worker.addEventListener('message', ({ data }: MessageEvent<WorkerResponse>) => {
    const p = pending.get(data.id);
    if (!p) return;
    if (data.type === 'progress') { p.onProgress?.(data.done, data.total); return; }
    pending.delete(data.id);
    if (data.type === 'error') p.reject(new Error(data.message));
    else p.resolve(data.result as never);
  });
  return worker;
}

function request<T>(msg: NewRequest, onProgress?: Progress): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = nextId++;
    const w = getWorker(); // a throw here rejects the promise
    pending.set(id, { resolve, reject, onProgress });
    try {
      w.postMessage({ ...msg, id });
    } catch (err) {
      pending.delete(id);
      throw err;
    }
  });
}

// The fallbacks are imported on demand so the ~2 MB tokenizer stays out of the first page load.

export async function inspectFiles(entries: FileEntry[]): Promise<Map<string, FileInfo>> {
  try {
    return await request({ type: 'inspect', entries });
  } catch {
    return (await import('./tokenCache')).inspectFiles(entries);
  }
}

export async function generateDigest(entries: FileEntry[], options: DigestOptions, onProgress?: Progress): Promise<DigestResult> {
  try {
    return await request({ type: 'digest', entries, options }, onProgress);
  } catch {
    return (await import('./digest')).generateDigest(entries, options, onProgress);
  }
}
