import { describe, it, expect } from 'vitest';
import { buildTree } from '../lib/buildTree';
import { DEFAULT_IGNORE_TEXT } from '../lib/defaultIgnore';
import { checkState, collectGitignores, computeIgnored, computeSelection, patternFor, toggleNode, type ManualRules } from '../lib/selection';
import type { TreeNode } from '../lib/types';
import { entry } from './helpers';

const none: ManualRules = { excludeText: '', includeText: '', forced: new Set() };
const ignoredBy = (paths: string[], gitignores: Record<string, string> = {}) =>
  [...computeIgnored(paths.map((p) => entry(p)), DEFAULT_IGNORE_TEXT, new Map(Object.entries(gitignores)))].sort();

describe('default rules', () => {
  it('ignores junk and secrets, keeps source', () => {
    expect(ignoredBy(['a/dist/x.js', 'a/package-lock.json', 'a/.env', 'a/.env.local', 'a/.env.example', 'a/src/i.ts']))
      .toEqual(['a/.env', 'a/.env.local', 'a/dist/x.js', 'a/package-lock.json']);
  });
  it('ignores common credential and infrastructure secret files', () => {
    const names = ['.npmrc', '.netrc', '.pypirc', '.envrc', 'client.p12', 'client.pfx', 'signing.jks', 'release.keystore', 'id_ecdsa', 'prod.tfvars', 'terraform.tfstate', 'credentials.json', 'service-account-prod.json'];
    expect(ignoredBy(names.map((name) => `app/${name}`))).toEqual(names.map((name) => `app/${name}`).sort());
  });
  it('does not ignore everything when the chosen folder itself is called build', () => {
    expect(ignoredBy(['build/src/i.ts', 'build/dist/x.js'])).toEqual(['build/dist/x.js']);
  });
});

describe('.gitignore', () => {
  it('anchors /patterns to the project root, not the picked folder name', () => {
    expect(ignoredBy(['app/secret/k', 'app/src/secret/k'], { app: '/secret\n' })).toEqual(['app/secret/k']);
  });
  it('applies nested files to their own folder only, and lets them re-include', () => {
    expect(ignoredBy(['app/gen/a', 'app/pkg/gen/a', 'app/x.txt', 'app/pkg/x.txt'], { app: '*.txt', 'app/pkg': 'gen/\n!x.txt' }))
      .toEqual(['app/pkg/gen/a', 'app/x.txt']);
  });
  it('handles Windows line endings', () => {
    expect(ignoredBy(['app/tmp/a', 'app/b.ts'], { app: 'tmp/\r\n*.foo\r\n' })).toEqual(['app/tmp/a']);
  });
  it('cannot switch a default rule off by accident', () => {
    expect(ignoredBy(['app/.env'], { app: '!.env' })).toEqual(['app/.env']);
  });
  it('is found at every level', async () => {
    const found = await collectGitignores([entry('app/.gitignore', 'a'), entry('app/p/.gitignore', 'b'), entry('app/x')]);
    expect(Object.fromEntries(found)).toEqual({ app: 'a', 'app/p': 'b' });
  });
});

describe('ticking boxes', () => {
  const paths = ['app/src/a.ts', 'app/src/b.ts', 'app/src/[id]/page.tsx', 'app/README.md', 'app/.env'];
  const entries = paths.map((p) => entry(p));
  const tree = buildTree(entries);
  const ruleIgnored = computeIgnored(entries, DEFAULT_IGNORE_TEXT, new Map());
  const find = (path: string): TreeNode => {
    const walk = (n: TreeNode): TreeNode | undefined => (n.path === path ? n : n.children.map(walk).find(Boolean));
    return walk(tree)!;
  };
  const included = (r: ManualRules) => {
    const s = computeSelection(entries, ruleIgnored, r);
    return paths.filter((p) => !s.ignored.has(p) && !s.struck.has(p));
  };
  const click = (r: ManualRules, path: string) => toggleNode(find(path), entries, ruleIgnored, r);

  it('writes the matching pattern, and removes it when ticked again', () => {
    const off = click(none, 'app/src');
    expect(off.excludeText).toBe('/src/\n');
    expect(included(off)).toEqual(['app/README.md']);
    expect(click(off, 'app/src')).toEqual(none);
  });

  it('never brings secrets back when the whole project is unticked and ticked', () => {
    const back = click(click(none, 'app'), 'app');
    expect(included(back)).not.toContain('app/.env');
    expect(back).toEqual(none);
  });

  it('escapes special characters such as Next.js [id] folders', () => {
    expect(patternFor(find('app/src/[id]'), 'app')).toBe('/src/\\[id\\]/');
    expect(included(click(none, 'app/src/[id]'))).toEqual(['app/src/a.ts', 'app/src/b.ts', 'app/README.md']);
  });

  it('can tick one file inside an unticked folder', () => {
    const r = click(click(none, 'app/src'), 'app/src/a.ts');
    expect(included(r)).toEqual(['app/src/a.ts', 'app/README.md']);
    expect(checkState(find('app/src'), computeSelection(entries, ruleIgnored, r))).toBe('partial');
  });

  it('lets an ignored file be ticked on purpose, and unticked again', () => {
    const on = click(none, 'app/.env');
    expect(included(on)).toContain('app/.env');
    expect(click(on, 'app/.env')).toEqual(none);
  });

  it('keeps typed patterns when boxes change', () => {
    const r = click({ ...none, excludeText: '*.md\n' }, 'app/src/a.ts');
    expect(r.excludeText).toBe('*.md\n/src/a.ts\n');
    expect(included(click(r, 'app/README.md'))).toContain('app/README.md'); // box beats pattern
  });

  it('supports only-include patterns', () => {
    expect(included({ ...none, includeText: '*.tsx' })).toEqual(['app/src/[id]/page.tsx']);
    expect(included({ ...none, includeText: '\n  \n' })).toHaveLength(4);
  });

  it('keeps folders apart when several are dropped together', () => {
    const two = [entry('web/src/a.ts'), entry('api/src/a.ts')];
    const r = toggleNode(buildTree(two).children.find((c) => c.name === 'web')!, two, new Set(), none);
    expect([...computeSelection(two, new Set(), r).struck]).toEqual(['web/src/a.ts']);
  });
});
