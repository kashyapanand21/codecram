import type { FileEntry } from '../lib/types';

export function entry(path: string, content: string | Uint8Array<ArrayBuffer> = 'x', type = ''): FileEntry {
  const file = new File([content], path.split('/').pop()!, { type });
  return { path, file, size: file.size };
}
