import { decodeText, looksBinary } from './binary';
import type { FileEntry } from './types';

export type ReadResult = { status: 'text'; text: string } | { status: 'binary' } | { status: 'unreadable' };

const MAX_CACHE_BYTES = 8 * 1024 * 1024;
const githubCache = new Map<string, { result: ReadResult; bytes: number }>();
let cacheBytes = 0;

/** The single place file contents are read, for disk and GitHub files alike. Never throws. */
export async function readEntry(entry: FileEntry): Promise<ReadResult> {
  if (looksBinary(entry.path)) return { status: 'binary' };
  if (!entry.file && entry.sha) {
    const cached = githubCache.get(entry.sha);
    if (cached) return cached.result;
  }
  try {
    let buffer: ArrayBuffer;
    if (entry.file) {
      buffer = await entry.file.arrayBuffer();
    } else {
      const res = await fetch(entry.url!);
      if (!res.ok) return { status: 'unreadable' };
      buffer = await res.arrayBuffer();
    }
    const text = decodeText(new Uint8Array(buffer));
    const result: ReadResult = text === null ? { status: 'binary' } : { status: 'text', text };
    if (!entry.file && entry.sha && buffer.byteLength <= MAX_CACHE_BYTES) {
      while (cacheBytes + buffer.byteLength > MAX_CACHE_BYTES && githubCache.size) {
        const oldestKey = githubCache.keys().next().value;
        if (oldestKey === undefined) break;
        cacheBytes -= githubCache.get(oldestKey)!.bytes;
        githubCache.delete(oldestKey);
      }
      githubCache.set(entry.sha, { result, bytes: buffer.byteLength });
      cacheBytes += buffer.byteLength;
    }
    return result;
  } catch {
    return { status: 'unreadable' }; // deleted, locked or changed since the folder was opened
  }
}

const CONCURRENCY = 8;

/** Reads entries a few at a time and hands them over strictly in order. */
export async function readInOrder(
  entries: FileEntry[],
  visit: (entry: FileEntry, result: ReadResult, index: number) => void
): Promise<void> {
  for (let i = 0; i < entries.length; i += CONCURRENCY) {
    const batch = entries.slice(i, i + CONCURRENCY);
    const results = await Promise.all(batch.map(readEntry));
    results.forEach((r, j) => visit(batch[j], r, i + j));
    await new Promise((resolve) => setTimeout(resolve, 0)); // keeps the tab alive on the main-thread fallback
  }
}
