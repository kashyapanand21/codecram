'use client';

import { useMemo, useState } from 'react';
import { formatBytes, formatTokens } from '@/lib/format';
import { copyText, downloadText } from '@/lib/output';
import type { DigestResult } from '@/lib/types';

/** Laying out megabytes of text freezes the page; copy and download always use the full text. */
const PREVIEW_CHARS = 60_000;
const BREAKDOWN_ROWS = 100;
const action = 'border border-ink px-3 py-1.5 font-mono text-xs hover:bg-ink hover:text-paper';

export default function OutputPanel({ digest, name, isStale = false }: { digest: DigestResult; name: string; isStale?: boolean }) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const largest = useMemo(() => [...digest.perFile].sort((a, b) => b.tokens - a.tokens), [digest]);
  const cut = digest.text.length > PREVIEW_CHARS;

  async function copy() {
    setCopyState((await copyText(digest.text)) ? 'copied' : 'failed');
    setTimeout(() => setCopyState('idle'), 2000);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-xs" data-testid="digest-summary">
          {digest.fileCount} files, {formatBytes(digest.totalSize)}, {formatTokens(digest.tokenCount)} tokens
        </p>
        <div className="flex gap-2">
          <button onClick={() => void copy()} className={action}>
            {copyState === 'copied' ? 'Copied' : copyState === 'failed' ? 'Copy blocked, use Download' : 'Copy'}
          </button>
          <button onClick={() => downloadText(digest.text, name, digest.format)} className={action}>
            Download .{digest.format === 'markdown' ? 'md' : 'txt'}
          </button>
        </div>
      </div>

      {isStale && <p role="status" className="mt-3 text-sm text-signal">Your selection has changed since this digest. Create it again to update.</p>}

      <div className="mt-3 space-y-1 text-sm">
        <details>
          <summary className="cursor-pointer">Tokens by file</summary>
          <ul className="max-h-48 overflow-auto py-2 font-mono text-xs">
            {largest.slice(0, BREAKDOWN_ROWS).map((f) => (
              <li key={f.path} className="flex justify-between gap-3 py-0.5"><span className="truncate">{f.path}</span><span>{formatTokens(f.tokens)}</span></li>
            ))}
            {largest.length > BREAKDOWN_ROWS && <li className="py-0.5 text-dim">and {largest.length - BREAKDOWN_ROWS} smaller files</li>}
          </ul>
        </details>
        {digest.skipped.length > 0 && (
          <details>
            <summary className="cursor-pointer">{digest.skipped.length} left out</summary>
            <ul className="max-h-48 overflow-auto py-2 font-mono text-xs">
              {digest.skipped.map((f) => (
                <li key={f.path} className="flex justify-between gap-3 py-0.5"><span className="truncate">{f.path}</span><span>{f.reason}</span></li>
              ))}
            </ul>
          </details>
        )}
      </div>

      <pre tabIndex={0} aria-label="Digest preview" className="mt-3 max-h-[420px] overflow-auto whitespace-pre-wrap break-words border-t border-ink/10 pt-3 font-mono text-xs leading-relaxed">
        {cut ? digest.text.slice(0, PREVIEW_CHARS) : digest.text}
      </pre>
      {cut && <p className="mt-2 text-xs text-dim">Preview only. Copy and Download give you the whole digest.</p>}
    </div>
  );
}
