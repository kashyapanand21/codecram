import { afterEach, expect, it, vi } from 'vitest';
import { readEntry } from '../lib/read';

afterEach(() => vi.unstubAllGlobals());

it('fetches each GitHub blob once across token counting and digest reads', async () => {
  const fetchMock = vi.fn(async () => new Response('export const value = 1;'));
  vi.stubGlobal('fetch', fetchMock);
  const entry = { path: 'repo/src/a.ts', url: 'https://raw.example/a.ts', sha: `cache-test-${crypto.randomUUID()}`, size: 22 };
  expect(await readEntry(entry)).toEqual({ status: 'text', text: 'export const value = 1;' });
  expect(await readEntry(entry)).toEqual({ status: 'text', text: 'export const value = 1;' });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
