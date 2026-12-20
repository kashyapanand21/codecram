'use client';

import type { Ingest } from '@/hooks/useIngest';
import { DEFAULT_IGNORE_TEXT, PRESETS } from '@/lib/defaultIgnore';

const box = 'mt-1 w-full border border-ink/25 bg-transparent px-2 py-1.5 font-mono text-xs text-ink';

export default function RulesPanel({ ingest, showIgnored, onShowIgnored }: {
  ingest: Ingest;
  showIgnored: boolean;
  onShowIgnored: (show: boolean) => void;
}) {
  const { prefs, setPrefs, rules } = ingest;
  const hasManual = !!(rules.excludeText || rules.includeText || rules.forced.size);

  return (
    <div className="space-y-4 text-sm">
      <div>
        <div className="flex items-center justify-between">
          <label htmlFor="max-size">Skip files larger than</label>
          <span className="flex items-center gap-1.5 font-mono text-xs">
            <input
              id="max-size"
              type="number"
              min={1}
              value={prefs.maxSizeKB || ''}
              onChange={(e) => setPrefs({ maxSizeKB: Math.max(0, Number(e.target.value) || 0) })}
              className="w-20 border border-ink/25 bg-transparent px-1.5 py-1 text-right"
            />
            KB
          </span>
        </div>
        <input
          type="range"
          min={10}
          max={2000}
          step={10}
          value={Math.min(2000, prefs.maxSizeKB)}
          onChange={(e) => setPrefs({ maxSizeKB: Number(e.target.value) })}
          aria-label="Maximum file size"
          className="mt-2 w-full accent-ink"
        />
      </div>

      <div className="space-y-2 border-t border-ink/10 pt-3">
        {!ingest.loaded?.source.githubUrl && (
          <label className="flex items-center justify-between">
            Follow .gitignore files
            <input type="checkbox" className="mark" checked={ingest.useGitignore} onChange={(e) => ingest.setUseGitignore(e.target.checked)} />
          </label>
        )}
        <label className="flex items-center justify-between">
          Show ignored files
          <input type="checkbox" className="mark" checked={showIgnored} onChange={(e) => onShowIgnored(e.target.checked)} />
        </label>
      </div>

      <fieldset className="border-t border-ink/10 pt-3">
        <legend className="sr-only">Presets</legend>
        <p aria-hidden>Also ignore the usual extras for</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {PRESETS.map((p) => {
            const on = ingest.presets.has(p.id);
            return (
              <button key={p.id} type="button" aria-pressed={on} title={p.patterns} onClick={() => ingest.togglePreset(p.id)}
                className={`border border-ink px-2 py-1 font-mono text-xs ${on ? 'bg-ink text-paper' : ''}`}>
                {p.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="space-y-3 border-t border-ink/10 pt-3">
        <div>
          <label htmlFor="exclude">Exclude</label>
          <textarea id="exclude" rows={3} spellCheck={false} value={rules.excludeText} onChange={(e) => ingest.setExcludeText(e.target.value)}
            placeholder={'*.test.ts\n/legacy/'} className={box} />
        </div>
        <div>
          <label htmlFor="include">Only include</label>
          <textarea id="include" rows={2} spellCheck={false} value={rules.includeText} onChange={(e) => ingest.setIncludeText(e.target.value)}
            placeholder="leave empty for everything" className={box} />
        </div>
        <div className="flex items-baseline justify-between gap-3 text-xs text-dim">
          <span>One pattern per line, .gitignore style. Ticking boxes edits the Exclude list.</span>
          {hasManual && <button onClick={ingest.clearManual} className="shrink-0 underline underline-offset-4 hover:text-ink">Clear</button>}
        </div>
      </div>

      <details className="border-t border-ink/10 pt-3">
        <summary className="cursor-pointer">Default ignore list</summary>
        <textarea rows={10} spellCheck={false} aria-label="Default ignore list" value={prefs.ignoreText}
          onChange={(e) => setPrefs({ ignoreText: e.target.value })} className={box} />
        <p className="mt-1 text-xs text-dim">Saved for next time. Folders like node_modules and .git are never read, whatever this says.</p>
        {prefs.ignoreText !== DEFAULT_IGNORE_TEXT && (
          <button onClick={() => setPrefs({ ignoreText: DEFAULT_IGNORE_TEXT })} className="mt-1 text-xs underline underline-offset-4">Restore the original list</button>
        )}
      </details>
    </div>
  );
}
