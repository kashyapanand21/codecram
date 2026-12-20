import { languageFor } from './languages';
import { readInOrder } from './read';
import { countTokens } from './tokens';
import type { DigestOptions, DigestResult, FileEntry, Progress } from './types';

function renderTree(paths: string[], notes: Map<string, string>): string {
  type Node = Map<string, Node>;
  const root: Node = new Map();
  for (const p of paths) {
    let node = root;
    for (const part of p.split('/')) {
      if (!node.has(part)) node.set(part, new Map());
      node = node.get(part)!;
    }
  }
  const lines: string[] = [];
  (function walk(node: Node, prefix: string, parent: string) {
    const kids = [...node];
    kids.forEach(([name, child], idx) => {
      const last = idx === kids.length - 1;
      const path = parent ? `${parent}/${name}` : name;
      const note = notes.get(path);
      lines.push(`${prefix}${last ? '└── ' : '├── '}${name}${note ? ` (not included: ${note})` : ''}`);
      walk(child, `${prefix}${last ? '    ' : '│   '}`, path);
    });
  })(root, '', '');
  return lines.join('\n');
}

/** A fence longer than any run of backticks inside, so file contents can't close it early. */
function fence(text: string): string {
  let longest = 0;
  for (const run of text.match(/`+/g) ?? []) longest = Math.max(longest, run.length);
  return '`'.repeat(Math.max(3, longest + 1));
}

function section(path: string, text: string, markdown: boolean): string {
  if (!markdown) return `FILE: ${path}\n${'-'.repeat(60)}\n${text}\n`;
  const f = fence(text);
  return `## ${path}\n\n${f}${languageFor(path)}\n${text}${text.endsWith('\n') || !text ? '' : '\n'}${f}\n`;
}

/** Turns already-selected files into one LLM-ready text: a directory tree, then each file. */
export async function generateDigest(
  entries: FileEntry[],
  opts: DigestOptions,
  onProgress?: Progress
): Promise<DigestResult> {
  const format = opts.format ?? 'text';
  const markdown = format === 'markdown';
  const sorted = [...entries].sort((a, b) => a.path.localeCompare(b.path));
  const skipped: DigestResult['skipped'] = [];
  const perFile: DigestResult['perFile'] = [];
  const sections: string[] = [];
  let totalSize = 0;

  const readable = sorted.filter((e) => {
    if (e.size <= opts.maxFileSizeBytes) return true;
    skipped.push({ path: e.path, reason: 'too large' });
    return false;
  });

  await readInOrder(readable, (entry, r, index) => {
    onProgress?.(index + 1, readable.length);
    if (r.status !== 'text') {
      skipped.push({ path: entry.path, reason: r.status });
      return;
    }
    const body = section(entry.path, r.text, markdown);
    sections.push(body);
    perFile.push({ path: entry.path, tokens: countTokens(body) });
    totalSize += entry.size;
  });

  const tree = renderTree(sorted.map((e) => e.path), new Map(skipped.map((s) => [s.path, s.reason])));
  const head = markdown
    ? `# Directory structure\n\n\`\`\`\n${tree}\n\`\`\`\n\n# Files\n`
    : `DIRECTORY STRUCTURE\n${tree}\n\n${'='.repeat(60)}\n`;

  return {
    text: [head, ...sections].join('\n'),
    format,
    tokenCount: perFile.reduce((sum, f) => sum + f.tokens, countTokens(head)),
    fileCount: perFile.length,
    totalSize,
    skipped,
    perFile,
  };
}
