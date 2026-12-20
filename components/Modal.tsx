'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** A native <dialog>: Escape, focus trapping and the backdrop come from the browser. */
export default function Modal({ open, onClose, label, className = '', children }: {
    open: boolean;
    onClose: () => void;
    label: string;
    className?: string;
    children: ReactNode;
}) {
    const ref = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        if (open) ref.current?.showModal();
        else ref.current?.close();
    }, [open]);

    return (
        <dialog
            ref={ref}
            aria-label={label}
            onClose={onClose}
            onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
            className={`modal ${className}`}
        >
            {open && children}
        </dialog>
    );
}

export function CloseButton({ onClick }: { onClick: () => void }) {
    return (
        <button onClick={onClick} aria-label="Close" className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center hover:text-signal">
            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M2 2l14 14M16 2L2 16" /></svg>
        </button>
    );
}