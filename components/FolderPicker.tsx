'use client';

import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { canPickDirectory, fromDataTransferItems, fromFileList, pickDirectory } from '@/lib/entries';
import type { LoadedSource } from '@/lib/types';
import Modal, { CloseButton } from './Modal';

const SKIP_KEY = 'codecram:skip-folder-guide';

/**
 * Owns every way of opening a folder. The browser's own permission message
 * can't be restyled or removed, so our guide explains it just before it shows.
 */
export default function FolderPicker({ onLoad, onError, children }: {
    onLoad: (source: LoadedSource) => void | Promise<void>;
    onError: (message: string) => void;
    children: (picker: { open: () => void; isDragging: boolean }) => ReactNode;
}) {
    const inputRef = useRef<HTMLInputElement>(null);
    const reading = useRef(false);
    const [view, setView] = useState<'closed' | 'guide' | 'reading'>('closed');
    const [isDragging, setDragging] = useState(false);
    const [dontShow, setDontShow] = useState(false);

    async function read(getSource: () => Promise<LoadedSource | null>) {
        if (reading.current) return;
        reading.current = true;
        setView('reading');
        try {
            const source = await getSource();
            if (source) await onLoad(source);
        } catch (err) {
            onError(`That folder could not be opened: ${err instanceof Error ? err.message : String(err)}`);
        } finally {
            reading.current = false;
            setView('closed');
        }
    }

    function browse() {
        if (canPickDirectory()) { void read(pickDirectory); return; }
        setView('closed');
        inputRef.current?.click();
    }

    function open() {
        let skip = false;
        try { skip = localStorage.getItem(SKIP_KEY) === '1'; } catch { /* storage blocked: show the guide */ }
        if (skip) browse();
        else setView('guide');
    }

    function proceed() {
        if (dontShow) try { localStorage.setItem(SKIP_KEY, '1'); } catch { /* the guide will show again */ }
        browse();
    }

    function handlePick(e: ChangeEvent<HTMLInputElement>) {
        if (!e.target.files?.length) return;
        const source = fromFileList(e.target.files);
        e.target.value = ''; // so picking the same folder again still fires
        void read(async () => source);
    }

    // The whole page accepts a drop; otherwise a near miss makes the browser open the file itself.
    const latestRead = useRef(read);
    useEffect(() => { latestRead.current = read; });
    useEffect(() => {
        const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
        const over = (e: DragEvent) => { if (hasFiles(e)) { e.preventDefault(); setDragging(true); } };
        const leave = (e: DragEvent) => { if (!e.relatedTarget) setDragging(false); };
        const drop = (e: DragEvent) => {
            if (!hasFiles(e)) return;
            e.preventDefault();
            setDragging(false);
            const items = e.dataTransfer?.items;
            if (items?.length) void latestRead.current(() => fromDataTransferItems(items));
        };
        window.addEventListener('dragover', over);
        window.addEventListener('dragleave', leave);
        window.addEventListener('drop', drop);
        return () => {
            window.removeEventListener('dragover', over);
            window.removeEventListener('dragleave', leave);
            window.removeEventListener('drop', drop);
        };
    }, []);

    const close = () => { if (!reading.current) setView('closed'); };

    return (
        <>
            {children({ open, isDragging })}
            <input
                ref={inputRef}
                type="file"
                webkitdirectory=""
                multiple
                hidden
                data-testid="folder-input"
                onChange={handlePick}
            />
            <Modal open={view !== 'closed'} onClose={close} label="Open your project folder" className="w-[600px]">
                {view === 'reading' ? (
                    <div className="p-8" role="status">
                        <h2 className="text-3xl font-extrabold tracking-tight">Reading your folder…</h2>
                        <p className="mt-2 text-dim">Large projects can take a few seconds.</p>
                        <div className="mt-6 h-3.5 overflow-hidden border-2 border-ink"><div className="reading-bar h-full w-1/3 bg-signal" /></div>
                    </div>
                ) : (
                    <Guide asksToUpload={!canPickDirectory()} dontShow={dontShow} onDontShow={setDontShow} onContinue={proceed} onClose={close} />
                )}
            </Modal>
        </>
    );
}

function Guide({ asksToUpload, dontShow, onDontShow, onContinue, onClose }: {
    asksToUpload: boolean;
    dontShow: boolean;
    onDontShow: (v: boolean) => void;
    onContinue: () => void;
    onClose: () => void;
}) {
    const button = asksToUpload ? 'Upload' : 'View files';
    const number = 'grid h-9 w-9 place-items-center bg-ink text-lg font-bold text-paper';
    return (
        <div className="p-5 sm:p-8">
            <div className="flex items-start justify-between gap-4">
                <h2 className="text-3xl font-extrabold leading-none tracking-tight">Open your project folder</h2>
                <CloseButton onClick={onClose} />
            </div>
            <ol className="my-6 space-y-5">
                <li className="grid grid-cols-[36px_1fr] gap-3.5">
                    <b className={number}>1</b>
                    <div>
                        <h3 className="text-lg font-semibold">Pick the folder that holds your code</h3>
                        <p className="text-dim">Choose the whole project, not a single file.</p>
                    </div>
                </li>
                <li className="grid grid-cols-[36px_1fr] gap-3.5">
                    <b className={number}>2</b>
                    <div>
                        <h3 className="text-lg font-semibold leading-snug">Your browser asks for permission. Choose “{button}”.</h3>
                        <p className="text-dim">
                            {asksToUpload ? 'Browsers call it an upload, but your files stay on this computer.' : 'This only lets this tab read the folder. Nothing is uploaded.'}
                        </p>
                        <div aria-hidden className="mt-3 max-w-[360px] rounded-[10px] border border-ink/20 bg-lift p-4 text-sm">
                            <strong>{asksToUpload ? 'Upload all files to this site?' : 'Let site view files?'}</strong>
                            <div className="mt-3 flex justify-end gap-2.5">
                                <span className="rounded-full bg-ink px-3.5 py-1 text-paper outline outline-[3px] outline-offset-[3px] outline-signal">{button}</span>
                                <span className="rounded-full border border-ink/20 px-3.5 py-1">Cancel</span>
                            </div>
                        </div>
                        <p className="mt-2 text-[13px] text-dim">Example. The wording differs between browsers.</p>
                    </div>
                </li>
            </ol>
            <div className="flex flex-wrap gap-2.5">
                <button onClick={onContinue} className="btn">Continue</button>
                <button onClick={onClose} className="btn btn-alt">Cancel</button>
            </div>
            <div className="mt-5 border-t border-ink/15 pt-4">
                <p><strong>Want to skip the browser’s question?</strong> Drag the folder onto the page instead.</p>
                <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-2.5">
                    <input type="checkbox" className="mark" checked={dontShow} onChange={(e) => onDontShow(e.target.checked)} />
                    Don’t show this again
                </label>
            </div>
        </div>
    );
}
