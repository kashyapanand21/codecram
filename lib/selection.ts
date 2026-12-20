import ignore, { type Ignore } from 'ignore';
import { readEntry } from './read';
import type { FileEntry, TreeNode } from './types';

/*
 * Which files end up in the digest. Nothing here is stored per file except
 * `forced`; everything else is derived from rules, so checkboxes and typed
 * patterns cannot drift apart.
 *
 *   ignored  = default rules, presets, .gitignore      (hidden unless "show ignored")
 *   struck   = the user's own exclude / only-include   (always visible, crossed out)
 *   forced   = files ticked by hand that a rule would remove; beats both
 */
export interface ManualRules {
  excludeText: string;
  includeText: string;
  forced: ReadonlySet<string>;
}

export interface Selection {
  ignored: Set<string>;
  struck: Set<string>;
}

const matcher = (text: string): Ignore => ignore().add(text);
const hasRules = (text: string) => text.split(/\r?\n/).some((l) => l.trim() && !l.startsWith('#'));

/** Path as the project sees it: "my-app/src/a.ts" → "src/a.ts". */
export function insideRoot(path: string): string {
  const slash = path.indexOf('/');
  return slash === -1 ? path : path.slice(slash + 1);
}

/** The shared top folder, or '' when several things were dropped together. */
export function commonRoot(entries: FileEntry[]): string {
  const first = entries[0]?.path.split('/')[0] ?? '';
  return entries.every((e) => e.path.startsWith(`${first}/`)) ? first : '';
}

/** Every .gitignore in the project, keyed by the folder it sits in. */
export async function collectGitignores(entries: FileEntry[]): Promise<Map<string, string>> {
  const found = new Map<string, string>();
  const files = entries.filter((e) => e.path.split('/').pop() === '.gitignore');
  await Promise.all(files.map(async (e) => {
    const r = await readEntry(e);
    if (r.status === 'text') found.set(e.path.split('/').slice(0, -1).join('/'), r.text);
  }));
  return found;
}

export function computeIgnored(
  entries: FileEntry[],
  ignoreText: string,
  gitignores: ReadonlyMap<string, string>
): Set<string> {
  const base = matcher(ignoreText);
  const perFolder = new Map([...gitignores].map(([dir, text]) => [dir, matcher(text)]));
  const ignored = new Set<string>();

  for (const { path } of entries) {
    if (base.ignores(insideRoot(path))) { ignored.add(path); continue; }
    if (perFolder.size === 0) continue;

    // Like git: patterns are relative to their own folder, deeper files win.
    let hit = false;
    const parts = path.split('/');
    for (let i = 0; i < parts.length; i++) {
      const ig = perFolder.get(parts.slice(0, i).join('/'));
      if (!ig) continue;
      const t = ig.test(parts.slice(i).join('/'));
      if (t.ignored) hit = true;
      else if (t.unignored) hit = false;
    }
    if (hit) ignored.add(path);
  }
  return ignored;
}

export function computeSelection(
  entries: FileEntry[],
  ruleIgnored: ReadonlySet<string>,
  { excludeText, includeText, forced }: ManualRules
): Selection {
  const root = commonRoot(entries);
  const exclude = matcher(excludeText);
  const include = hasRules(includeText) ? matcher(includeText) : null;
  const ignored = new Set<string>();
  const struck = new Set<string>();

  for (const { path } of entries) {
    if (forced.has(path)) continue;
    const rel = root ? insideRoot(path) : path;
    if (ruleIgnored.has(path)) ignored.add(path);
    else if (exclude.ignores(rel) || (include && !include.ignores(rel))) struck.add(path);
  }
  return { ignored, struck };
}

/** The exact pattern that means "this file or folder", with special characters escaped (think `[slug]`). */
export function patternFor(node: Pick<TreeNode, 'path' | 'type'>, root: string): string {
  const rel = root ? (node.path === root ? '' : node.path.slice(root.length + 1)) : node.path;
  if (!rel) return '/*';
  const escaped = rel.replace(/[\\[\]*?]/g, '\\$&').replace(/ $/, '\\ ');
  return `/${escaped}${node.type === 'folder' ? '/' : ''}`;
}

export type CheckState = 'checked' | 'unchecked' | 'partial';

/** A folder's tick ignores files hidden by rules, unless rules hide everything in it. */
export function checkState(node: TreeNode, { ignored, struck }: Selection): CheckState {
  let on = 0;
  let off = 0;
  for (const p of node.leafPaths) {
    if (ignored.has(p)) continue;
    if (struck.has(p)) off++;
    else on++;
  }
  if (on === 0) return 'unchecked';
  return off === 0 ? 'checked' : 'partial';
}

/**
 * Ticking a box edits the exclude patterns, which is what keeps the two in
 * sync: untick src/ and "/src/" appears in the box; tick it and the line goes.
 */
export function toggleNode(
  node: TreeNode,
  entries: FileEntry[],
  ruleIgnored: ReadonlySet<string>,
  rules: ManualRules
): ManualRules {
  const root = commonRoot(entries);
  const before = computeSelection(entries, ruleIgnored, rules);
  const turnOn = checkState(node, before) !== 'checked';

  // Lines written for this node or anything under it are superseded either way.
  const own = new Set<string>();
  (function collect(n: TreeNode) {
    own.add(patternFor(n, root));
    n.children.forEach(collect);
  })(node);
  const lines = rules.excludeText.split(/\r?\n/).filter((l) => !own.has(l));
  const join = (ls: string[]) => { const t = ls.join('\n').replace(/^\n+|\n+$/g, ''); return t && `${t}\n`; };

  const forced = new Set(rules.forced);
  if (!turnOn) {
    for (const p of node.leafPaths) forced.delete(p);
    const next = { ...rules, excludeText: join(lines), forced };
    const after = computeSelection(entries, ruleIgnored, next);
    if (checkState(node, after) === 'unchecked') return next;
    return { ...next, excludeText: join([...lines.filter(Boolean), patternFor(node, root)]) };
  }

  const next = { ...rules, excludeText: join(lines), forced };
  const after = computeSelection(entries, ruleIgnored, next);
  // Force only what the user can mean: ticking a normal folder must never pull
  // its ignored .env back in. A fully ignored node was ticked on purpose.
  const allIgnored = node.leafPaths.every((p) => after.ignored.has(p));
  for (const p of node.leafPaths) {
    if (after.struck.has(p) || allIgnored) forced.add(p);
  }
  return next;
}
