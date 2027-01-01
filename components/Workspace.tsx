'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Ingest } from '@/hooks/useIngest';
import { formatBytes, formatTokens } from '@/lib/format';
import type { LoadedSource, TreeNode } from '@/lib/types';
import CommandPalette from './CommandPalette';
import FileTree from './FileTree';
import { Logo } from './Landing';
import Modal, { CloseButton } from './Modal';
import OutputPanel from './OutputPanel';
import RulesPanel from './RulesPanel';

export default function Workspace({ ingest, source, tree }: { ingest: Ingest; source: LoadedSource; tree: TreeNode }) {
    const { estimate, progress, prefs, digest } = ingest;
    const [search, setSearch] = useState('');
    const [showIgnored, setShowIgnored] = useState(false);
    const [showOptions, setShowOptions] = useState(false); // phones only
    const [showDigest, setShowDigest] = useState(false);
    const [showPalette, setShowPalette] = useState(false);

    useEffect(() => { window.scrollTo(0, 0); }, []);
    useEffect(() => { if (digest) setShowDigest(true); }, [digest]);
    useEffect(() => {
        const stopFileNavigation = (event: DragEvent) => {
            if (Array.from(event.dataTransfer?.types ?? []).includes('Files')) event.preventDefault();
        };
        window.addEventListener('dragover', stopFileNavigation);
        window.addEventListener('drop', stopFileNavigation);
        return () => {
            window.removeEventListener('dragover', stopFileNavigation);
            window.removeEventListener('drop', stopFileNavigation);
        };
    }, []);

    const openPalette = useCallback(() => setShowPalette(true), []);
    const create = () => { if (estimate.files > 0 && !progress) void ingest.generate(); };
    const files = `${estimate.files} ${estimate.files === 1 ? 'file' : 'files'}`;
    const step = showDigest ? 2 : 1;

    return (
        <>
            <header className="sticky top-0 z-10 border-b-2 border-ink bg-paper">
                <div className="mx-auto flex min-h-16 max-w-[1240px] items-center gap-6 px-4 sm:px-[4vw]">
                    <button onClick={ingest.reset} aria-label="Codecram home"><Logo /></button>
                    <ol className="mx-auto hidden gap-6 md:flex">
                        {['Choose folder', 'Pick files', 'Copy digest'].map((s, i) => (
                            <li key={s} aria-current={i === step ? 'step' : undefined} className={`-mb-0.5 border-b-4 py-[18px] ${i === step ? 'border-signal font-semibold' : 'border-transparent text-dim'}`}>{s}</li>
                        ))}
                    </ol>
                    <button onClick={openPalette} className="ml-auto min-h-11 border border-ink/25 bg-lift px-3.5 text-dim md:ml-0">
                        Quick search<kbd className="ml-3.5 hidden font-mono text-[13px] sm:inline">Ctrl K</kbd>
                    </button>
                </div>
            </header>

            <main className="mx-auto grid max-w-[1240px] items-start gap-[clamp(24px,5vw,72px)] px-4 pb-40 pt-8 sm:px-[4vw] lg:grid-cols-[minmax(0,1fr)_380px] lg:pb-16">
                <section className="min-w-0" aria-label="Files">
                    <h1 className="text-[34px] font-extrabold leading-[1.05] tracking-tight">Which files should your AI see?</h1>
                    <p className="mb-4 mt-2 text-dim">
                        <span className="font-mono text-[15px] text-ink">{source.name}</span>: {source.entries.length} found, {ingest.selection.ignored.size} ignored.{' '}
                        <button onClick={ingest.reset} className="text-ink underline underline-offset-4">Choose another folder</button>
                    </p>
                    {source.notice && <p role="status" className="mb-4 border-2 border-ink p-3">{source.notice}</p>}
                    {source.unreadable.length > 0 && (
                        <details className="mb-4 border-2 border-ink p-3">
                            <summary className="cursor-pointer">{source.unreadable.length} files or folders could not be opened</summary>
                            <ul className="mt-2 max-h-40 overflow-auto font-mono text-sm">{source.unreadable.map((p) => <li key={p}>{p}</li>)}</ul>
                        </details>
                    )}
                    <input
                        type="search"
                        aria-label="Search files"
                        placeholder="Filter by name"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="mb-2 h-12 w-full border-2 border-ink bg-lift px-3.5 text-base"
                    />
                    <FileTree tree={tree} summaries={ingest.summaries} onToggle={ingest.toggle} search={search} showIgnored={showIgnored} />
                </section>

                <aside
                    aria-label="Digest options"
                    className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-[auto_auto_1fr] border-t-2 border-ink bg-lift lg:sticky lg:inset-auto lg:top-24 lg:flex lg:max-h-[calc(100svh-112px)] lg:flex-col lg:border-2"
                >
                    <div className="row-start-2 bg-signal px-4 py-2.5 text-white lg:px-5 lg:py-5">
                        <p className="text-[26px] font-extrabold leading-none tracking-tight tabular-nums lg:text-6xl">{formatTokens(estimate.tokens)}</p>
                        <p className="text-[13px] lg:mt-1 lg:text-base">
                            {estimate.pending ? 'Tokens, still counting' : 'Estimated tokens'}<span className="hidden lg:inline">, {formatBytes(estimate.bytes)}</span>
                        </p>
                    </div>
                    <div className={`col-span-3 row-start-1 max-h-[60svh] overflow-auto p-4 lg:block lg:max-h-none lg:min-h-0 lg:flex-1 lg:p-5 ${showOptions ? 'sheet' : 'hidden'}`}>
                        <RulesPanel ingest={ingest} showIgnored={showIgnored} onShowIgnored={setShowIgnored} />
                        <div className="mt-4 flex items-center justify-between border-t border-ink/15 pt-3">
                            <label htmlFor="format">Output format</label>
                            <select
                                id="format"
                                value={prefs.format}
                                onChange={(e) => ingest.setPrefs({ format: e.target.value === 'markdown' ? 'markdown' : 'text' })}
                                className="h-11 border-2 border-ink bg-lift px-2"
                            >
                                <option value="text">Plain text</option>
                                <option value="markdown">Markdown</option>
                            </select>
                        </div>
                    </div>
                    <button onClick={() => setShowOptions(!showOptions)} aria-expanded={showOptions} className="row-start-2 border-r border-ink/15 px-3.5 font-semibold lg:hidden">Options</button>
                    <div className="row-start-2 p-2 lg:border-t-2 lg:border-ink lg:p-5">
                        <button onClick={create} disabled={estimate.files === 0 || !!progress} className="btn w-full !px-2">
                            {progress ? `Reading ${progress.done} of ${progress.total}…` : <>Create digest<span className="hidden sm:inline">&nbsp;from {files}</span></>}
                        </button>
                        {digest && <button onClick={() => setShowDigest(true)} className="mt-2 min-h-10 w-full border-2 border-ink px-2 font-semibold">View digest</button>}
                    </div>
                </aside>
            </main>

            <Modal open={showDigest} onClose={() => setShowDigest(false)} label="Your digest" className="w-[860px]">
                <div className="p-5 sm:p-8">
                    <div className="mb-4 flex items-start justify-between gap-4">
                        <div>
                            <h2 className="text-3xl font-extrabold leading-none tracking-tight">Your digest is ready</h2>
                            <p className="mt-2 text-dim">Copy it, then paste it into your AI chat.</p>
                        </div>
                        <CloseButton onClick={() => setShowDigest(false)} />
                    </div>
                    {digest && <OutputPanel digest={digest} name={source.name} isStale={ingest.isStale} />}
                </div>
            </Modal>

            <CommandPalette
                open={showPalette}
                onOpen={openPalette}
                onClose={() => setShowPalette(false)}
                tree={tree}
                isOn={(path) => ingest.summaries.get(path)?.state === 'checked'}
                onToggle={ingest.toggle}
                actions={[
                    { label: 'Create digest', hint: 'Action', run: create },
                    { label: 'Use Markdown output', hint: 'Action', run: () => ingest.setPrefs({ format: 'markdown' }) },
                    { label: 'Use plain text output', hint: 'Action', run: () => ingest.setPrefs({ format: 'text' }) },
                    { label: 'Choose another folder', hint: 'Action', run: ingest.reset },
                ]}
            />
        </>
    );
}
