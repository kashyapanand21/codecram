'use client';

import { useEffect, useState } from 'react';
import { fromDirectoryHandle } from '@/lib/entries';
import { formatTokens } from '@/lib/format';
import { fromGitHub } from '@/lib/github';
import { clearHistory, listHistory, removeFromHistory, type HistoryItem, type SavedSettings } from '@/lib/history';
import type { LoadedSource } from '@/lib/types';
import OutputPanel from './OutputPanel';

type Permissioned = FileSystemDirectoryHandle & { requestPermission?(o: { mode: 'read' }): Promise<PermissionState> };

export default function HistoryList({ onLoad, onError, keepHistory, onKeepHistory }: {
  onLoad: (source: LoadedSource, settings: SavedSettings) => void | Promise<void>;
  onError: (message: string) => void;
  keepHistory: boolean;
  onKeepHistory: (keep: boolean) => void;
}) {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [openId, setOpenId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const refresh = () => listHistory().then(setItems, () => setItems([]));
  useEffect(() => { void refresh(); }, []);

  async function reopen(item: HistoryItem) {
    setBusyId(item.id!);
    try {
      if (item.githubUrl) {
        await onLoad(await fromGitHub(item.githubUrl), item.settings);
        return;
      }
      const handle = item.handle as Permissioned;
      if (handle.requestPermission && (await handle.requestPermission({ mode: 'read' })) !== 'granted') {
        onError('The browser needs your permission to read that folder again.');
        return;
      }
      await onLoad(await fromDirectoryHandle(handle), item.settings);
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="mt-8" aria-labelledby="history-heading">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="history-heading" className="text-sm font-semibold">Recent digests</h2>
        {items.length > 0 && (
          <button onClick={() => void clearHistory().then(refresh)} className="text-xs text-dim underline underline-offset-4 hover:text-ink">Delete all</button>
        )}
      </div>

      <ul className="mt-2">
        {items.map((item) => (
          <li key={item.id} className="border-t border-ink/10 py-2">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
              <span className="min-w-0 flex-1 truncate font-mono text-xs">{item.name}</span>
              <span className="font-mono text-xs text-dim">
                {item.digest.fileCount} files, {formatTokens(item.digest.tokenCount)} tokens, {new Date(item.createdAt).toLocaleDateString()}
              </span>
              <span className="flex gap-3 text-xs">
                <button onClick={() => setOpenId(openId === item.id ? null : item.id!)} className="underline underline-offset-4">{openId === item.id ? 'Close' : 'View'}</button>
                {(item.handle || item.githubUrl) && (
                  <button onClick={() => void reopen(item)} disabled={busyId !== null} className="underline underline-offset-4">{busyId === item.id ? 'Opening…' : 'Reopen folder'}</button>
                )}
                <button onClick={() => void removeFromHistory(item.id!).then(refresh)} className="text-dim underline underline-offset-4">Delete</button>
              </span>
            </div>
            {openId === item.id && <div className="mt-3"><OutputPanel digest={item.digest} name={item.name} /></div>}
          </li>
        ))}
      </ul>

      <label className="mt-2 flex items-center gap-2 text-xs text-dim">
        <input type="checkbox" className="mark" checked={keepHistory} onChange={(e) => onKeepHistory(e.target.checked)} />
        Keep my last 10 digests in this browser
      </label>
    </section>
  );
}
