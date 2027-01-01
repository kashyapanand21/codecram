import { afterEach, describe, it, expect, vi } from 'vitest';
import { fromGitHub, parseGitHubUrl } from '../lib/github';

afterEach(() => vi.unstubAllGlobals());

describe('parseGitHubUrl', () => {
  it('accepts the usual ways of writing a repo', () => {
    const want = { owner: 'vercel', repo: 'next.js', rest: [] };
    for (const s of ['vercel/next.js', 'https://github.com/vercel/next.js', 'github.com/vercel/next.js.git', ' https://www.github.com/vercel/next.js/?tab=readme#x ']) {
      expect(parseGitHubUrl(s)).toEqual(want);
    }
  });
  it('keeps the branch and folder', () => expect(parseGitHubUrl('https://github.com/o/r/tree/main/src/lib')?.rest).toEqual(['main', 'src', 'lib']));
  it('rejects anything else', () => {
    for (const s of ['', 'hello', 'https://gitlab.com/a/b', 'github.com/o/r/issues/3']) expect(parseGitHubUrl(s)).toBeNull();
  });
});

describe('fromGitHub', () => {
  const respond = (routes: Record<string, unknown>, missing = 404) =>
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      const key = Object.keys(routes).find((k) => url.endsWith(k));
      return key ? Response.json(routes[key]) : new Response('', { status: missing });
    }));
  const tree = { truncated: false, tree: [
    { path: 'src', type: 'tree', mode: '040000' }, { path: 'src/a b#.ts', type: 'blob', mode: '100644', size: 9, sha: 'abc123' },
    { path: 'link', type: 'blob', mode: '120000', size: 2 }, { path: 'README.md', type: 'blob', mode: '100644', size: 3 },
  ] };

  it('lists the default branch with safe download links', async () => {
    respond({ '/repos/o/r': { default_branch: 'dev' }, '/git/trees/dev?recursive=1': tree });
    const r = await fromGitHub('o/r');
    expect(r.entries.map((e) => e.path)).toEqual(['r/src/a b#.ts', 'r/README.md']);
    expect(r.entries[0].url).toBe('https://raw.githubusercontent.com/o/r/dev/src/a%20b%23.ts');
    expect(r.entries[0].sha).toBe('abc123');
  });
  it('works out branches with slashes, then narrows to the folder', async () => {
    respond({ '/git/trees/feat%2Fx?recursive=1': tree });
    expect((await fromGitHub('github.com/o/r/tree/feat/x/src')).entries.map((e) => e.path)).toEqual(['r/src/a b#.ts']);
  });
  it('explains a missing repo and a rate limit', async () => {
    respond({});
    await expect(fromGitHub('o/r')).rejects.toThrow(/private/);
    respond({}, 403);
    await expect(fromGitHub('o/r')).rejects.toThrow(/limiting/);
  });
});
