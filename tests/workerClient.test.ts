import { afterEach, beforeEach, it, expect, vi } from 'vitest';
import { entry } from './helpers';

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

it('finishes on the main thread when the worker script fails to load', async () => {
  vi.stubGlobal('Worker', class extends EventTarget {
    constructor() { super(); setTimeout(() => this.dispatchEvent(new Event('error')), 5); }
    postMessage() {}
    terminate() {}
  });
  const { generateDigest } = await import('../lib/workerClient');
  const r = await generateDigest([entry('a.ts', 'hello')], { maxFileSizeBytes: 100 });
  expect(r.fileCount).toBe(1);
});

it('works without Worker support', async () => {
  vi.stubGlobal('Worker', undefined);
  const { inspectFiles } = await import('../lib/workerClient');
  expect((await inspectFiles([entry('a.ts', 'hello')])).get('a.ts')?.status).toBe('text');
});
