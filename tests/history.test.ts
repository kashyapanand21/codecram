import 'fake-indexeddb/auto';
import { beforeEach, it, expect } from 'vitest';
import { clearHistory, listHistory, removeFromHistory, saveToHistory } from '../lib/history';

const item = (name: string, text = 't') => ({
  name, createdAt: 1, digest: { text, format: 'text' as const, tokenCount: 1, fileCount: 1, totalSize: 1, skipped: [], perFile: [] },
  settings: { excludeText: '', includeText: '', forced: [], presets: [], useGitignore: true },
});
beforeEach(clearHistory);

it('keeps the ten newest, newest first', async () => {
  for (let i = 0; i < 13; i++) await saveToHistory(item(`p${i}`));
  expect((await listHistory()).map((h) => h.name)).toEqual(['p12', 'p11', 'p10', 'p9', 'p8', 'p7', 'p6', 'p5', 'p4', 'p3']);
});
it('replaces the older digest of the same folder, and deletes', async () => {
  await saveToHistory(item('a', 'old'));
  await saveToHistory(item('b'));
  await saveToHistory(item('a', 'new'));
  const items = await listHistory();
  expect(items.map((h) => [h.name, h.digest.text])).toEqual([['a', 'new'], ['b', 't']]);
  await removeFromHistory(items[0].id!);
  expect(await listHistory()).toHaveLength(1);
});
