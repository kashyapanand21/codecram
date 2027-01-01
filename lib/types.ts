export interface FileEntry {
  path: string;
  size: number;
  /** Set for files read from disk. */
  file?: File;
  /** Set for files that live in a public GitHub repo. */
  url?: string;
  /** Git blob identity, used to share a successful content read across passes. */
  sha?: string;
}

/** Everything a "pick a folder / drop / GitHub URL" action produces. */
export interface LoadedSource {
  name: string;
  entries: FileEntry[];
  /** Paths the browser or OS refused to open while listing the folder. */
  unreadable: string[];
  /** Present when the folder came from the modern picker; lets history reopen it. */
  handle?: FileSystemDirectoryHandle;
  githubUrl?: string;
  /** Anything the user should know, e.g. GitHub returned a partial listing. */
  notice?: string;
}

export interface TreeNode {
  name: string;
  path: string;
  type: 'file' | 'folder';
  children: TreeNode[];
  size: number;
  /** paths of every file beneath this node (or just itself, if a file) */
  leafPaths: string[];
}

/** What we learned about a file by actually reading it. */
export type FileInfo = { status: 'text'; tokens: number } | { status: 'binary' } | { status: 'unreadable' };

export type DigestFormat = 'text' | 'markdown';

export interface DigestOptions {
  maxFileSizeBytes: number;
  format?: DigestFormat;
}

export interface DigestResult {
  text: string;
  format: DigestFormat;
  tokenCount: number;
  fileCount: number;
  totalSize: number;
  skipped: { path: string; reason: string }[];
  perFile: { path: string; tokens: number }[];
}

export type Progress = (done: number, total: number) => void;
