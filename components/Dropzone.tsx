'use client';

import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { canPickDirectory, fromDataTransferItems, fromFileList, pickDirectory } from '@/lib/entries';
import type { LoadedSource } from '@/lib/types';

export default function Dropzone({ onLoad, onError }: {
  onLoad: (source: LoadedSource) => void | Promise<void>;
  onError: (message: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setDragging] = useState(false);
  const [isReading, setReading] = useState(false);

  async function read(getSource: () => Promise<LoadedSource | null>) {
    setReading(true);
    try {
      const source = await getSource();
      if (source) await onLoad(source);
    } catch (err) {
      onError(`That folder could not be opened: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setReading(false);
    }
  }

  function open() {
    if (isReading) return;
    if (canPickDirectory()) void read(pickDirectory);
    else inputRef.current?.click();
  }

  function handleDrop(e: DragEvent<HTMLButtonElement>) {
    e.preventDefault();
    setDragging(false);
    const items = e.dataTransfer?.items;
    if (isReading || !items?.length) return;
    void read(() => fromDataTransferItems(items));
  }

  function handlePick(e: ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files?.length) return;
    const source = fromFileList(files);
    e.target.value = ''; // so picking the same folder again still fires
    void read(async () => source);
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        aria-busy={isReading}
        className="block w-full cursor-pointer border-2 border-ink bg-paper px-6 py-14 text-center"
      >
        <span className={`mx-auto flex max-w-sm flex-col items-center border-2 border-dashed px-6 py-10 transition-colors ${isDragging ? 'border-signal' : 'border-ink/25'}`}>
          <span className="text-lg font-semibold text-ink">{isReading ? 'Reading the folder…' : 'Drop a folder here'}</span>
          <span className="mt-2 font-mono text-xs text-dim">or click to choose one</span>
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        webkitdirectory=""
        multiple
        hidden
        data-testid="folder-input"
        onChange={handlePick}
      />
    </>
  );
}
