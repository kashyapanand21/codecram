'use client';

import { useState, type FormEvent } from 'react';
import { fromGitHub } from '@/lib/github';
import type { LoadedSource } from '@/lib/types';

export default function GitHubInput({ onLoad, onError }: {
  onLoad: (source: LoadedSource) => void | Promise<void>;
  onError: (message: string) => void;
}) {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await onLoad(await fromGitHub(url));
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 border-2 border-ink p-4">
      <label htmlFor="github-url" className="text-sm font-semibold">Or open a public GitHub repo</label>
      <div className="mt-2 flex gap-2">
        <input
          id="github-url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="owner/repo or a github.com link"
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 border border-ink/25 bg-transparent px-2 py-2 font-mono text-xs"
        />
        <button type="submit" disabled={busy || !url.trim()} className="bg-ink px-4 font-mono text-xs text-paper disabled:opacity-40">
          {busy ? 'Opening…' : 'Open repo'}
        </button>
      </div>
      <p className="mt-2 text-xs text-dim">Downloads straight from GitHub to this browser.</p>
    </form>
  );
}
