import type { DigestOptions, DigestResult, FileEntry, FileInfo } from '../types';

export type WorkerRequest =
  | { id: number; type: 'inspect'; entries: FileEntry[] }
  | { id: number; type: 'digest'; entries: FileEntry[]; options: DigestOptions };

export type WorkerResponse =
  | { id: number; type: 'progress'; done: number; total: number }
  | { id: number; type: 'done'; result: Map<string, FileInfo> | DigestResult }
  | { id: number; type: 'error'; message: string };
