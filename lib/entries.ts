import { isHardIgnored, isHardIgnoredName } from './defaultIgnore';
import type { FileEntry, LoadedSource } from './types';

type Out = Pick<LoadedSource, 'entries' | 'unreadable'>;

const nameOf = (entries: FileEntry[]) => entries[0]?.path.split('/')[0] ?? 'folder';
const add = (out: Out, path: string, file: File) => { out.entries.push({ path, file, size: file.size }); };

/** Chrome and Edge. Unlike <input webkitdirectory>, it lets us skip node_modules instead of listing it. */
export function canPickDirectory(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

/** Returns null when the user closes the picker. */
export async function pickDirectory(): Promise<LoadedSource | null> {
  try {
    const handle = await (window as unknown as { showDirectoryPicker(): Promise<FileSystemDirectoryHandle> }).showDirectoryPicker();
    return await fromDirectoryHandle(handle);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return null;
    throw err;
  }
}

export async function fromDirectoryHandle(handle: FileSystemDirectoryHandle): Promise<LoadedSource> {
  const out: Out = { entries: [], unreadable: [] };

  async function walk(dir: FileSystemDirectoryHandle, path: string) {
    const jobs: Promise<void>[] = [];
    try {
      for await (const child of (dir as unknown as { values(): AsyncIterable<FileSystemHandle> }).values()) {
        const childPath = `${path}/${child.name}`;
        if (child.kind === 'directory') {
          if (!isHardIgnoredName(child.name)) jobs.push(walk(child as FileSystemDirectoryHandle, childPath));
        } else {
          jobs.push((child as FileSystemFileHandle).getFile().then(
            (file) => add(out, childPath, file),
            () => { out.unreadable.push(childPath); }
          ));
        }
      }
    } catch {
      out.unreadable.push(path);
    }
    await Promise.all(jobs);
  }

  await walk(handle, handle.name);
  return { name: handle.name, handle, ...out };
}

/** From a plain <input webkitdirectory> selection (Firefox, Safari). */
export function fromFileList(fileList: FileList): LoadedSource {
  const out: Out = { entries: [], unreadable: [] };
  for (const file of Array.from(fileList)) {
    const path = file.webkitRelativePath || file.name; // "my-repo/src/index.ts"
    if (!isHardIgnored(path)) add(out, path, file);
  }
  return { name: nameOf(out.entries), ...out };
}

/** From a drag-and-drop event (supports nested folders). */
export async function fromDataTransferItems(items: DataTransferItemList): Promise<LoadedSource> {
  const out: Out = { entries: [], unreadable: [] };
  // Must run before the first await: the browser empties `items` after the event.
  const roots = Array.from(items)
    .map((item) => item.webkitGetAsEntry?.())
    .filter((e): e is FileSystemEntry => !!e);
  await Promise.all(roots.map((entry) => walkEntry(entry, entry.name, out)));
  return { name: roots.length === 1 ? roots[0].name : 'dropped files', ...out };
}

/** One locked or over-long path is recorded and skipped; it must not sink the whole drop. */
async function walkEntry(entry: FileSystemEntry, path: string, out: Out): Promise<void> {
  try {
    if (entry.isFile) {
      add(out, path, await new Promise<File>((ok, fail) => (entry as FileSystemFileEntry).file(ok, fail)));
      return;
    }
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    for (;;) {
      // readEntries hands over at most 100 at a time, and an empty batch at the end
      const batch = await new Promise<FileSystemEntry[]>((ok, fail) => reader.readEntries(ok, fail));
      if (batch.length === 0) return;
      await Promise.all(
        batch
          .filter((child) => !(child.isDirectory && isHardIgnoredName(child.name)))
          .map((child) => walkEntry(child, `${path}/${child.name}`, out))
      );
    }
  } catch {
    out.unreadable.push(path);
  }
}
