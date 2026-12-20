import { readInOrder } from './read';
import { countTokens } from './tokens';
import type { FileEntry, FileInfo } from './types';

/** Reads every entry once. Each one gets an answer, so nothing is ever retried in a loop. */
export async function inspectFiles(entries: FileEntry[]): Promise<Map<string, FileInfo>> {
  const infos = new Map<string, FileInfo>();
  await readInOrder(entries, (entry, r) => {
    infos.set(entry.path, r.status === 'text' ? { status: 'text', tokens: countTokens(r.text) } : r);
  });
  return infos;
}
