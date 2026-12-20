'use client';

import type { Ingest } from '@/hooks/useIngest';
import FolderPicker from './FolderPicker';
import GitHubInput from './GitHubInput';
import HistoryList from './HistoryList';
import PullBack from './PullBack';

export function Logo() {
    return <span className="text-[22px] font-extrabold tracking-tight">CODE<span className="text-signal">C</span>RAM</span>;
}

const STEPS = [
    { title: 'Choose your folder', text: 'Drag it in, or pick it from your computer. Junk like node_modules is skipped for you.' },
    { title: 'Keep only what matters', text: 'Untick files you don’t need. The token count changes as you go.' },
    { title: 'Copy the digest', text: 'One clean text or Markdown file, ready to paste into your AI chat.' },
];
const title = 'text-[clamp(32px,4vw,52px)] font-extrabold leading-[1.05] tracking-tight';
const band = 'mx-auto max-w-[1240px] px-4 sm:px-[4vw]';

export default function Landing({ ingest }: { ingest: Ingest }) {
    return (
        <FolderPicker onLoad={ingest.load} onError={ingest.setError}>
            {({ open, isDragging }) => (
                <main>
                    <PullBack
                        intro={
                            <>
                                <Logo />
                                <div className="grid items-end gap-5 md:grid-cols-[1.1fr_1fr] md:gap-[6vw]">
                                    <div>
                                        <h1 className="text-[clamp(36px,5vw,68px)] font-extrabold leading-[1.03] tracking-tight [text-wrap:balance]">
                                            Turn a folder into one file your AI can read
                                        </h1>
                                        <p className="mt-3 max-w-[44ch] text-dim sm:text-lg">
                                            Pick a project, untick what you don’t need, copy the result. Your files never leave this computer.
                                        </p>
                                    </div>
                                    <div className={`border-2 border-dashed px-6 py-[3.4svh] text-center transition-colors ${isDragging ? 'border-white bg-signal text-white' : 'border-ink bg-white'}`}>
                                        <p className="text-[22px] font-bold">Drop your project folder here</p>
                                        <p className="mb-4 mt-1">or pick it from your computer</p>
                                        <button onClick={open} className="btn">Choose a folder</button>
                                    </div>
                                </div>
                            </>
                        }
                        outro={
                            <>
                                <h2 className="text-[clamp(34px,4.6vw,62px)] font-extrabold leading-[1.03] tracking-tight">Every file, on one page</h2>
                                <p className="mb-6 mt-4 text-lg">Paste it into Claude, ChatGPT or any other AI, and it can see your whole project.</p>
                                <button onClick={open} className="btn btn-light">Open your folder</button>
                            </>
                        }
                    />

                    <section className={`${band} py-16 md:py-28`}>
                        <h2 className={title}>Three steps, about a minute</h2>
                        <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-10">
                            {STEPS.map((s, i) => (
                                <li key={s.title} className="border-t-2 border-ink pt-4">
                                    <span className="text-5xl font-extrabold text-signal">{i + 1}</span>
                                    <h3 className="mt-3 text-[22px] font-bold">{s.title}</h3>
                                    <p className="mt-1 text-dim">{s.text}</p>
                                </li>
                            ))}
                        </ol>
                    </section>

                    <section className="bg-ink text-paper">
                        <div className={`${band} grid items-center gap-8 py-16 md:grid-cols-2 md:gap-[6vw] md:py-24`}>
                            <h2 className={title}>Your code stays on your computer</h2>
                            <div className="max-w-[52ch] space-y-3.5 text-lg">
                                <p>Codecram has no server. Your browser reads the folder and builds the digest right in this tab.</p>
                                <p>Passwords and keys in files like <code className="font-mono">.env</code> are left out unless you tick them yourself.</p>
                            </div>
                        </div>
                    </section>

                    <section className={`${band} grid gap-12 py-16 md:grid-cols-2 md:gap-[6vw] md:py-24`}>
                        <GitHubInput onLoad={ingest.load} onError={ingest.setError} />
                        <HistoryList
                            onLoad={ingest.load}
                            onError={ingest.setError}
                            keepHistory={ingest.prefs.keepHistory}
                            onKeepHistory={(keepHistory) => ingest.setPrefs({ keepHistory })}
                        />
                    </section>
                </main>
            )}
        </FolderPicker>
    );
}