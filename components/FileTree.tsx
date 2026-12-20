'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import { formatTokens } from '@/lib/format';
import type { NodeSummary } from '@/lib/summary';
import type { TreeNode } from '@/lib/types';

const PAGE = 200;

/** Paths to show for a query: matches, everything inside a matching folder, and their ancestors. */
function searchMatches(root: TreeNode, query: string): Set<string> {
  const shown = new Set<string>();
  (function visit(node: TreeNode, inherited: boolean): boolean {
    const hit = inherited || (node.path !== '' && node.name.toLowerCase().includes(query));
    let any = hit || (query.includes('/') && node.path.toLowerCase().includes(query));
    for (const c of node.children) any = visit(c, hit) || any;
    if (any) shown.add(node.path);
    return any;
  })(root, false);
  return shown;
}

interface Props {
  tree: TreeNode;
  summaries: ReadonlyMap<string, NodeSummary>;
  onToggle: (node: TreeNode) => void;
  search: string;
  showIgnored: boolean;
}

export default function FileTree({ tree, summaries, onToggle, search, showIgnored }: Props) {
  const query = search.trim().toLowerCase();
  const matches = useMemo(() => (query ? searchMatches(tree, query) : null), [tree, query]);
  const [openOverrides, setOpen] = useState<ReadonlyMap<string, boolean>>(new Map());

  const visible = (n: TreeNode) =>
    (!matches || matches.has(n.path)) && (showIgnored || !summaries.get(n.path)?.ignored);

  if (!tree.children.some(visible)) {
    return (
      <p className="text-sm text-dim">
        {query ? `No file or folder matches “${search.trim()}”.` : 'Every file here is hidden by the ignore rules. Turn on “Show ignored files” to see them.'}
      </p>
    );
  }

  const ctx: Ctx = {
    summaries, onToggle, visible,
    isOpen: (n, depth) => !!matches || (openOverrides.get(n.path) ?? depth < 2),
    setOpen: (path, open) => setOpen((prev) => new Map(prev).set(path, open)),
  };
  return <Level nodes={tree.children} depth={0} ctx={ctx} />;
}

interface Ctx {
  summaries: ReadonlyMap<string, NodeSummary>;
  onToggle: (node: TreeNode) => void;
  visible: (n: TreeNode) => boolean;
  isOpen: (n: TreeNode, depth: number) => boolean;
  setOpen: (path: string, open: boolean) => void;
}

function Level({ nodes, depth, ctx }: { nodes: TreeNode[]; depth: number; ctx: Ctx }) {
  const [limit, setLimit] = useState(PAGE);
  const shown = nodes.filter(ctx.visible);
  return (
    <ul className={depth === 0 ? '' : 'drop-in pl-4 sm:pl-7'}>
      {shown.slice(0, limit).map((n, i) => <Row key={n.path} node={n} depth={depth} index={i} ctx={ctx} />)}
      {shown.length > limit && (
        <li>
          <button onClick={() => setLimit(limit + PAGE)} className="py-1 text-xs underline underline-offset-4">
            Show {Math.min(PAGE, shown.length - limit)} more of {shown.length - limit}
          </button>
        </li>
      )}
    </ul>
  );
}

function Row({ node, depth, index, ctx }: { node: TreeNode; depth: number; index: number; ctx: Ctx }) {
  const s = ctx.summaries.get(node.path);
  if (!s) return null;
  const isFolder = node.type === 'folder';
  const open = isFolder && ctx.isOpen(node, depth);
  const off = s.state === 'unchecked';

  return (
    <li style={{ '--i': index } as CSSProperties}>
      <div className="flex min-h-11 items-center gap-2 border-b border-ink/15">
        <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            className="mark"
            checked={s.state === 'checked'}
            ref={(el) => { if (el) el.indeterminate = s.state === 'partial'; }}
            onChange={() => ctx.onToggle(node)}
          />
          <span title={node.path} className={`truncate font-mono text-[15px] ${isFolder ? 'font-medium' : ''} ${off ? 'text-dim line-through' : 'text-ink'}`}>
            {node.name}
          </span>
        </label>
        {isFolder && (
          <button
            onClick={() => ctx.setOpen(node.path, !open)}
            aria-expanded={open}
            aria-label={`${open ? 'Collapse' : 'Expand'} ${node.name}`}
            className="grid h-11 w-11 shrink-0 place-items-center hover:text-signal"
          >
            <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" className={`transition-transform ${open ? 'rotate-90' : ''}`}><path d="M4 1l6 6-6 6" /></svg>
          </button>
        )}
        <span className="w-20 shrink-0 text-right font-mono text-sm text-dim">
          {s.ignored ? 'ignored' : !off && s.note ? s.note : s.tokens !== null ? formatTokens(s.tokens) : ''}
        </span>
      </div>
      {open && <Level nodes={node.children} depth={depth + 1} ctx={ctx} />}
    </li>
  );
}
