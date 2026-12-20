'use client';

import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import type { TreeNode } from '@/lib/types';
import Modal from './Modal';

export interface Command { label: string; hint: string; run: () => void }

const MAX_RESULTS = 50;

function filesIn(tree: TreeNode): TreeNode[] {
    const out: TreeNode[] = [];
    (function walk(n: TreeNode) {
        if (n.type === 'file') out.push(n);
        n.children.forEach(walk);
    })(tree);
    return out;
}

export default function CommandPalette({ open, onOpen, onClose, tree, actions, isOn, onToggle }: {
    open: boolean;
    onOpen: () => void;
    onClose: () => void;
    tree: TreeNode;
    actions: Command[];
    isOn: (path: string) => boolean;
    onToggle: (node: TreeNode) => void;
}) {
    const [query, setQuery] = useState('');
    const [active, setActive] = useState(0);
    const files = useMemo(() => filesIn(tree), [tree]);

    useEffect(() => {
        const onKey = (e: globalThis.KeyboardEvent) => {
            if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'k') return;
            e.preventDefault();
            if (!document.querySelector('dialog[open]')) onOpen();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onOpen]);
    useEffect(() => { if (open) { setQuery(''); setActive(0); } }, [open]);

    const q = query.trim().toLowerCase();
    const results: Command[] = !open ? [] : [
        ...actions.filter((a) => a.label.toLowerCase().includes(q)),
        ...files.filter((f) => f.path.toLowerCase().includes(q)).slice(0, MAX_RESULTS)
            .map((f) => ({ label: f.path, hint: isOn(f.path) ? 'Untick' : 'Tick', run: () => onToggle(f) })),
    ];

    function choose(command?: Command) {
        if (!command) return;
        onClose();
        command.run();
    }
    function onKeyDown(e: KeyboardEvent) {
        if (e.key === 'Enter') { e.preventDefault(); choose(results[active]); return; }
        const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
        if (!step || !results.length) return;
        e.preventDefault();
        const next = (active + step + results.length) % results.length;
        setActive(next);
        document.getElementById(`cmd-${next}`)?.scrollIntoView({ block: 'nearest' });
    }

    return (
        <Modal open={open} onClose={onClose} label="Search files and actions" className="w-[600px]">
            <input
                autoFocus
                role="combobox"
                aria-expanded
                aria-controls="cmd-list"
                aria-activedescendant={results.length ? `cmd-${active}` : undefined}
                aria-label="Search files and actions"
                placeholder="Search files or actions"
                autoComplete="off"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setActive(0); }}
                onKeyDown={onKeyDown}
                className="w-full border-b-2 border-ink bg-transparent px-5 py-4 text-lg outline-none"
            />
            <ul id="cmd-list" role="listbox" aria-label="Results" className="max-h-[50svh] overflow-auto p-2">
                {results.map((r, i) => (
                    <li
                        key={r.label}
                        id={`cmd-${i}`}
                        role="option"
                        aria-selected={i === active}
                        onClick={() => choose(r)}
                        onMouseMove={() => setActive(i)}
                        className={`flex cursor-pointer justify-between gap-3 px-3 py-2.5 ${i === active ? 'bg-ink text-paper' : ''}`}
                    >
                        <span className="truncate font-mono text-[15px]">{r.label}</span><span className="shrink-0">{r.hint}</span>
                    </li>
                ))}
                {results.length === 0 && <li className="px-3 py-2.5 text-dim">Nothing matches. Try part of a file name.</li>}
            </ul>
        </Modal>
    );
}