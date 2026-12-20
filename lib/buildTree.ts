import type { FileEntry, TreeNode } from './types';

export function buildTree(entries: FileEntry[]): TreeNode {
  const root: TreeNode = { name: '', path: '', type: 'folder', children: [], size: 0, leafPaths: [] };
  const folders = new Map<string, TreeNode>([['', root]]);

  function folderFor(path: string): TreeNode {
    const known = folders.get(path);
    if (known) return known;
    const slash = path.lastIndexOf('/');
    const node: TreeNode = { name: path.slice(slash + 1), path, type: 'folder', children: [], size: 0, leafPaths: [] };
    folders.set(path, node);
    folderFor(slash === -1 ? '' : path.slice(0, slash)).children.push(node);
    return node;
  }

  for (const entry of entries) {
    const slash = entry.path.lastIndexOf('/');
    folderFor(slash === -1 ? '' : entry.path.slice(0, slash)).children.push({
      name: entry.path.slice(slash + 1),
      path: entry.path,
      type: 'file',
      children: [],
      size: entry.size,
      leafPaths: [entry.path],
    });
  }

  finish(root);
  return root;
}

function finish(node: TreeNode) {
  if (node.type === 'file') return;
  for (const child of node.children) {
    finish(child);
    node.size += child.size;
    // A loop, not push(...spread): spreading 100k+ paths overflows the call stack.
    for (const p of child.leafPaths) node.leafPaths.push(p);
  }
  node.children.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}
