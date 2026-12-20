'use client';

import { useState } from 'react';
import { useIngest } from '@/hooks/useIngest';
import { formatBytes, formatTokens } from '@/lib/format';
import Dropzone from './Dropzone';
import FileTree from './FileTree';
import GitHubInput from './GitHubInput';
import HistoryList from './HistoryList';
import OutputPanel from './OutputPanel';
import RulesPanel from './RulesPanel';

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="bg-paper p-5">
      <div className="text-sm text-dim">{label}</div>
      <div className={`mt-1 text-4xl font-extrabold ${accent ? 'text-signal' : ''}`}>{value}</div>
    </div>
  );
}

export default function IngestTool() {
  const ingest = useIngest();
  const { loaded, estimate, progress, prefs, error } = ingest;
  const [search, setSearch] = useState('');
  const [showIgnored, setShowIgnored] = useState(false);

  const errorBox = error && (
    <p role="alert" className="mb-4 border-2 border-signal p-3 text-sm">{error}</p>
  );

  if (!loaded) {
    return (
      <div className="mx-auto max-w-xl">
        {errorBox}
        <Dropzone onLoad={ingest.load} onError={ingest.setError} />
        <GitHubInput onLoad={ingest.load} onError={ingest.setError} />
        <HistoryList onLoad={ingest.load} onError={ingest.setError} keepHistory={prefs.keepHistory} onKeepHistory={(keepHistory) => ingest.setPrefs({ keepHistory })} />
      </div>
    );
  }

  const { source, tree } = loaded;
  const ignoredCount = ingest.selection.ignored.size;

  return (
    <>
      {errorBox}
      {source.notice && <p role="status" className="mb-4 border border-ink p-3 text-sm">{source.notice}</p>}
      {source.unreadable.length > 0 && (
        <details className="mb-4 border border-ink p-3 text-sm">
          <summary className="cursor-pointer">{source.unreadable.length} files or folders could not be opened</summary>
          <ul className="mt-2 max-h-40 overflow-auto font-mono text-xs">{source.unreadable.map((p) => <li key={p}>{p}</li>)}</ul>
        </details>
      )}

      <div className="border-2 border-ink bg-ink">
        <div className="grid gap-[2px] sm:grid-cols-3">
          <Stat label="Files in digest" value={String(estimate.files)} />
          <Stat label={estimate.pending ? 'Tokens, still counting' : 'Estimated tokens'} value={formatTokens(estimate.tokens)} accent />
          <Stat label="Size" value={formatBytes(estimate.bytes)} />
        </div>

        <div className="mt-[2px] grid gap-[2px] lg:grid-cols-12">
          <section className="min-w-0 bg-paper p-5 lg:col-span-7" aria-label="Files">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <span className="text-dim">{source.entries.length} found, {ignoredCount} ignored</span>
              <button onClick={() => { setSearch(''); ingest.reset(); }} className="underline underline-offset-4">Choose another folder</button>
            </div>
            <input
              type="search"
              aria-label="Search files"
              placeholder="Search files"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="mb-3 w-full border border-ink/25 bg-transparent px-2 py-2 font-mono text-xs"
            />
            <div className="max-h-[720px] overflow-auto">
              <FileTree tree={tree} summaries={ingest.summaries} onToggle={ingest.toggle} search={search} showIgnored={showIgnored} />
            </div>
          </section>

          <section className="bg-paper p-5 lg:col-span-5" aria-label="Rules">
            <RulesPanel ingest={ingest} showIgnored={showIgnored} onShowIgnored={setShowIgnored} />

            <div className="mt-4 flex items-center justify-between border-t border-ink/10 pt-3 text-sm">
              <label htmlFor="format">Output format</label>
              <select id="format" value={prefs.format} onChange={(e) => ingest.setPrefs({ format: e.target.value === 'markdown' ? 'markdown' : 'text' })}
                className="border border-ink/25 bg-paper px-2 py-1 font-mono text-xs">
                <option value="text">Plain text</option>
                <option value="markdown">Markdown</option>
              </select>
            </div>
            <button
              onClick={() => void ingest.generate()}
              disabled={estimate.files === 0 || !!progress}
              className="mt-4 w-full bg-ink py-3 text-sm font-semibold text-paper hover:opacity-90 disabled:opacity-40"
            >
              {progress ? `Reading ${progress.done} of ${progress.total}…` : `Create digest from ${estimate.files} ${estimate.files === 1 ? 'file' : 'files'}`}
            </button>
          </section>
        </div>

        {ingest.digest && (
          <section className="mt-[2px] bg-paper p-5" aria-label="Digest">
            <OutputPanel digest={ingest.digest} name={source.name} isStale={ingest.isStale} />
          </section>
        )}
      </div>
    </>
  );
}
