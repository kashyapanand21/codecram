import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

// Runs against the real production build, with the real security headers.

const FILES: Record<string, string | Buffer> = {
  'src/index.ts': 'export const answer: number = 42;\n',
  'src/util.ts': 'export const twice = (n: number) => n * 2;\n',
  'src/[id]/page.tsx': 'export default () => null;\n',
  'README.md': '# Demo\n```js\n1\n```\n',
  'secret/key.txt': 'TOP-SECRET',
  '.env': 'PASSWORD=hunter2',
  '.gitignore': '/secret\r\n',
  'blob.dat': Buffer.from([1, 0, 2, 0, 3]),
  'node_modules/dep/index.js': 'nope',
};
let dir: string;

test.beforeAll(() => {
  dir = path.join(mkdtempSync(path.join(tmpdir(), 'codecram-')), 'build'); // a name the old version choked on
  for (const [name, content] of Object.entries(FILES)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), content);
  }
});
test.afterAll(() => rmSync(path.dirname(dir), { recursive: true, force: true }));

let problems: string[];
test.beforeEach(({ page }) => {
  problems = [];
  page.on('pageerror', (e) => problems.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
});
test.afterEach(() => expect(problems).toEqual([]));

async function openFolder(page: Page) {
  await page.goto('/');
  await page.getByTestId('folder-input').setInputFiles(dir);
  await expect(page.getByText('Estimated tokens')).toBeVisible();
}
const create = (page: Page) => page.getByRole('button', { name: /Create digest/ });
const preview = (page: Page) => page.getByLabel('Digest preview');
const closeDigest = (page: Page) => page.getByRole('dialog', { name: 'Your digest' }).getByRole('button', { name: 'Close' }).click();

test('folder to digest, with the right files in it', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await openFolder(page);
  await expect(create(page)).toHaveText('Create digest from 5 files');
  await create(page).click();
  await expect(preview(page)).toContainText('answer: number = 42');
  const text = await preview(page).innerText();
  expect(text).toContain('blob.dat (not included: binary)');
  for (const bad of ['TOP-SECRET', 'hunter2', 'nope']) expect(text).not.toContain(bad);
  expect(page.workers()).toHaveLength(1); // the background worker is really in use, not the fallback
  expect(requests.filter((u) => !/^(blob:)?http:\/\/localhost/.test(u))).toEqual([]); // nothing left this machine
});

test('boxes and patterns stay in sync, and a changed selection is flagged', async ({ page }) => {
  await openFolder(page);
  await create(page).click();
  await closeDigest(page);
  await page.getByLabel('src', { exact: true }).click();
  await expect(page.getByLabel('Exclude')).toHaveValue('/src/\n');
  await expect(create(page)).toHaveText('Create digest from 2 files');
  await page.getByRole('button', { name: 'View digest' }).click();
  await expect(page.getByText(/selection has changed/)).toBeVisible();
  await closeDigest(page);
  await page.getByLabel('Exclude').fill('*.md');
  await expect(page.getByLabel('README.md')).not.toBeChecked();
  await expect(page.getByLabel('src', { exact: true })).toBeChecked();
  await page.getByLabel('Only include').fill('src/');
  await expect(create(page)).toHaveText('Create digest from 3 files');
});

test('markdown: copy and download give the full text', async ({ page }) => {
  await openFolder(page);
  await page.getByLabel('Output format').selectOption('markdown');
  await create(page).click();
  await expect(preview(page)).toContainText('```ts');
  await page.getByRole('button', { name: 'Copy', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Download/ }).click()]);
  expect(download.suggestedFilename()).toBe('build-digest.md');
  const lf = (t: string) => t.replace(/\r\n/g, '\n'); // the clipboard may convert line endings
  expect(lf(readFileSync(await download.path(), 'utf8'))).toBe(lf(copied));
});

test('presets, size limit and preferences', async ({ page }) => {
  await openFolder(page);
  await page.getByRole('button', { name: 'Skip docs' }).click();
  await expect(create(page)).toHaveText('Create digest from 4 files');
  await page.getByLabel('Skip files larger than').fill('0');
  await expect(create(page)).toBeDisabled();
  await page.getByLabel('Skip files larger than').fill('50');
  await page.reload();
  await openFolder(page);
  await expect(page.getByLabel('Skip files larger than')).toHaveValue('50');
});

test('modern picker: skips junk folders, and history can reopen the folder', async ({ page }) => {
  // A real directory handle from the browser's private file system stands in for the OS dialog.
  await page.addInitScript(() => {
    (window as unknown as { showDirectoryPicker: unknown }).showDirectoryPicker = async () => {
      const root = await navigator.storage.getDirectory();
      const app = await root.getDirectoryHandle('picked', { create: true });
      const write = async (d: FileSystemDirectoryHandle, name: string, text: string) => {
        const w = await (await d.getFileHandle(name, { create: true })).createWritable();
        await w.write(text);
        await w.close();
      };
      await write(app, 'main.py', 'print("hello")');
      await write(app, 'old.py', 'print("old")');
      await write(await app.getDirectoryHandle('node_modules', { create: true }), 'x.js', 'junk');
      return app;
    };
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Choose a folder' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('2 found')).toBeVisible();
  await page.getByRole('checkbox', { name: 'old.py' }).click();
  await create(page).click();
  await expect(preview(page)).toContainText('print("hello")');

  await page.reload();
  await expect(page.getByText('picked')).toBeVisible();
  await page.getByRole('button', { name: 'View' }).click();
  await expect(preview(page)).toContainText('print("hello")');
  await page.getByRole('button', { name: 'Reopen folder' }).click();
  await expect(page.getByRole('checkbox', { name: 'old.py' })).not.toBeChecked();
  await expect(create(page)).toHaveText('Create digest from 1 file');
});

test('history can be switched off and deleted', async ({ page }) => {
  await openFolder(page);
  await create(page).click();
  await expect(preview(page)).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Delete all' }).click();
  await expect(page.getByRole('button', { name: 'View' })).toHaveCount(0);
  await page.getByLabel(/Keep my last 10/).uncheck();
  await openFolder(page);
  await create(page).click();
  await expect(preview(page)).toBeVisible();
  await page.reload();
  await expect(page.getByText('Recent digests')).toBeVisible();
  await expect(page.getByRole('button', { name: 'View' })).toHaveCount(0);
});

test('GitHub repo', async ({ page }) => {
  const cors = { 'access-control-allow-origin': '*' };
  await page.route('https://api.github.com/repos/o/r', (r) => r.fulfill({ json: { default_branch: 'main' }, headers: cors }));
  await page.route('https://api.github.com/repos/o/r/git/trees/**', (r) => r.fulfill({
    json: { truncated: false, tree: [{ path: 'lib/a.go', type: 'blob', mode: '100644', size: 12 }, { path: 'logo.png', type: 'blob', mode: '100644', size: 9 }] }, headers: cors,
  }));
  await page.route('https://raw.githubusercontent.com/o/r/main/lib/a.go', (r) => r.fulfill({ body: 'package main', headers: cors }));
  await page.goto('/');
  await page.getByLabel(/public GitHub repo/).fill('https://github.com/o/r');
  await page.getByRole('button', { name: 'Open repo' }).click();
  await create(page).click();
  await expect(preview(page)).toContainText('package main');
  await closeDigest(page);
  await page.getByRole('button', { name: 'Choose another folder' }).click();
  await page.getByLabel(/public GitHub repo/).fill('not a repo');
  await page.getByRole('button', { name: 'Open repo' }).click();
  await expect(page.getByRole('alert').first()).toContainText('does not look like a GitHub repo');
});

test('still works when the worker cannot load', async ({ page }) => {
  await page.addInitScript(() => {
    const Real = Worker;
    window.Worker = function () { return new Real('/missing.js'); } as unknown as typeof Worker;
  });
  await openFolder(page);
  await create(page).click();
  await expect(preview(page)).toContainText('answer: number = 42');
  problems = problems.filter((p) => !p.includes('404'));
});
