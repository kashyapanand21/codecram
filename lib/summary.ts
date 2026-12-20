import { looksBinary } from './binary';
import { checkState, type CheckState, type Selection } from './selection';
import type { FileInfo, TreeNode } from './types';

export interface NodeSummary {
  state: CheckState;
  /** Every file here is removed by default rules or .gitignore. */
  ignored: boolean;
  /** Tokens this node adds to the digest; null when it adds nothing or isn't counted yet. */
  tokens: number | null;
  /** Why a ticked file still won't be in the digest. */
  note?: 'binary' | 'too large' | 'unreadable';
}

/** One pass over the tree, so rendering a row is a lookup rather than a re-scan. */
export function summarize(
  tree: TreeNode,
  selection: Selection,
  infos: ReadonlyMap<string, FileInfo>,
  maxBytes: number
): Map<string, NodeSummary> {
  const out = new Map<string, NodeSummary>();

  (function visit(node: TreeNode): NodeSummary {
    let result: NodeSummary;
    if (node.type === 'file') {
      const state = checkState(node, selection);
      const info = infos.get(node.path);
      const note =
        looksBinary(node.path) || info?.status === 'binary' ? 'binary'
        : info?.status === 'unreadable' ? 'unreadable'
        : node.size > maxBytes ? 'too large'
        : undefined;
      const tokens = state === 'checked' && !note && info?.status === 'text' ? info.tokens : null;
      result = { state, ignored: selection.ignored.has(node.path), tokens, note };
    } else {
      let tokens: number | null = null;
      let ignored = node.children.length > 0;
      let on = false;
      let off = false;
      for (const child of node.children) {
        const c = visit(child);
        if (c.tokens !== null) tokens = (tokens ?? 0) + c.tokens;
        if (c.ignored) continue;
        ignored = false;
        if (c.state !== 'unchecked') on = true;
        if (c.state !== 'checked') off = true;
      }
      result = { state: !on ? 'unchecked' : off ? 'partial' : 'checked', ignored, tokens };
    }
    out.set(node.path, result);
    return result;
  })(tree);

  return out;
}
