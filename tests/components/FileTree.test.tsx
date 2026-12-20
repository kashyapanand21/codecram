// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import FileTree from '@/components/FileTree';
import { buildTree } from '@/lib/buildTree';
import { summarize } from '@/lib/summary';
import type { FileInfo } from '@/lib/types';

const tree = buildTree(['app/src/a.ts', 'app/src/b.ts', 'app/README.md', 'app/.env'].map((path) => ({ path, size: 10 })));
const infos = new Map<string, FileInfo>([['app/src/a.ts', { status: 'text', tokens: 5 }], ['app/src/b.ts', { status: 'text', tokens: 7 }]]);

function setup({ struck = [] as string[], search = '', showIgnored = false } = {}) {
  const onToggle = vi.fn();
  const summaries = summarize(tree, { ignored: new Set(['app/.env']), struck: new Set(struck) }, infos, 1000);
  render(<FileTree tree={tree} summaries={summaries} onToggle={onToggle} search={search} showIgnored={showIgnored} />);
  return { onToggle, box: (name: string) => screen.getByLabelText(name) as HTMLInputElement };
}

describe('FileTree', () => {
  afterEach(cleanup);

  it('shows a ticked project even though it contains ignored files', () => {
    const { box } = setup();
    expect(box('app').checked).toBe(true);
    expect(screen.queryByText('.env')).not.toBeInTheDocument();
  });
  it('shows ignored files on request', () => {
    setup({ showIgnored: true });
    expect(screen.getByText('.env')).toBeInTheDocument();
  });
  it('keeps an unticked file visible so it can be ticked again', () => {
    const { box } = setup({ struck: ['app/src/a.ts'] });
    expect(box('a.ts').checked).toBe(false);
    expect(box('src').indeterminate).toBe(true);
  });
  it('adds up tokens for selected files only', () => {
    setup({ struck: ['app/src/a.ts'] });
    expect(screen.getAllByText('7')).toHaveLength(3); // b.ts, src, app
  });
  it('reports which node was toggled, and collapses separately', () => {
    const { box, onToggle } = setup();
    fireEvent.click(box('src'));
    expect(onToggle).toHaveBeenCalledWith(expect.objectContaining({ path: 'app/src' }));
    fireEvent.click(screen.getByRole('button', { name: 'Collapse src' }));
    expect(screen.queryByText('a.ts')).not.toBeInTheDocument();
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
  it('searches files with their folders, and folders with their contents', () => {
    setup({ search: 'a.ts' });
    expect(screen.getByText('src')).toBeInTheDocument();
    expect(screen.queryByText('b.ts')).not.toBeInTheDocument();
    cleanup();
    setup({ search: 'src' });
    expect(screen.getByText('b.ts')).toBeInTheDocument();
    cleanup();
    setup({ search: 'zzz' });
    expect(screen.getByText(/No file or folder matches/)).toBeInTheDocument();
  });
});
