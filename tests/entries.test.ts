import { describe, it, expect } from 'vitest';
import { fromDataTransferItems, fromFileList } from '../lib/entries';

const file = (name: string) => ({ isFile: true, isDirectory: false, name, file: (ok: (f: File) => void) => ok(new File(['x'], name)) });
const locked = (name: string) => ({ isFile: true, isDirectory: false, name, file: (_: unknown, fail: (e: Error) => void) => fail(new Error('locked')) });
const dir = (name: string, kids: unknown[]) => ({
  isFile: false, isDirectory: true, name,
  createReader: () => { const batches = [kids, []]; return { readEntries: (ok: (b: unknown[]) => void) => ok(batches.shift()!) }; },
});
const drop = (...roots: unknown[]) => fromDataTransferItems(roots.map((r) => ({ webkitGetAsEntry: () => r })) as unknown as DataTransferItemList);

describe('reading a dropped folder', () => {
  it('skips one locked file instead of losing the whole drop', async () => {
    const r = await drop(dir('app', [file('a.ts'), locked('b.ts')]));
    expect(r.entries.map((e) => e.path)).toEqual(['app/a.ts']);
    expect(r.unreadable).toEqual(['app/b.ts']);
  });
  it('never enters node_modules, but allows a project with an unlucky name', async () => {
    const r = await drop(dir('venv', [dir('node_modules', [file('x.js')]), file('a.ts')]));
    expect(r.entries.map((e) => e.path)).toEqual(['venv/a.ts']);
  });
});

it('reads an <input webkitdirectory> selection', () => {
  const f = (p: string) => Object.assign(new File(['x'], 'f'), {}) && Object.defineProperty(new File(['x'], 'f'), 'webkitRelativePath', { value: p });
  const r = fromFileList([f('build/a.ts'), f('build/node_modules/x/i.js')] as unknown as FileList);
  expect(r.name).toBe('build');
  expect(r.entries.map((e) => e.path)).toEqual(['build/a.ts']);
});
