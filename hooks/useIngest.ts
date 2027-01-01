'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { looksBinary } from '@/lib/binary';
import { buildTree } from '@/lib/buildTree';
import { DEFAULT_IGNORE_TEXT, PRESETS } from '@/lib/defaultIgnore';
import { saveToHistory, type SavedSettings } from '@/lib/history';
import { collectGitignores, computeIgnored, computeSelection, toggleNode, type ManualRules } from '@/lib/selection';
import { summarize } from '@/lib/summary';
import { generateDigest, inspectFiles } from '@/lib/workerClient';
import type { DigestFormat, DigestResult, FileEntry, FileInfo, LoadedSource, TreeNode } from '@/lib/types';

const PREFS_KEY = 'codecram:prefs';
const NO_RULES: ManualRules = { excludeText: '', includeText: '', forced: new Set() };
const NO_GITIGNORES: ReadonlyMap<string, string> = new Map();
const COUNT_BATCH = 100;

interface Prefs { ignoreText: string; maxSizeKB: number; format: DigestFormat; keepHistory: boolean }
const DEFAULT_PREFS: Prefs = { ignoreText: DEFAULT_IGNORE_TEXT, maxSizeKB: 300, format: 'text', keepHistory: true };
// The exact list shipped before the expanded secrets defaults. Treat persisted copies as defaults.
const PREVIOUS_DEFAULT_IGNORE_TEXT = DEFAULT_IGNORE_TEXT
  .replace('*.p12\n*.pfx\n*.jks\n*.keystore\n', '')
  .replace('id_ecdsa\n.npmrc\n.netrc\n.pypirc\n.envrc\n*.tfvars\n*.tfstate\ncredentials.json\nservice-account*.json\n', '');

export function resolveIgnoreText(saved: unknown): string {
  return typeof saved === 'string' && saved !== DEFAULT_IGNORE_TEXT && saved !== PREVIOUS_DEFAULT_IGNORE_TEXT
    ? saved
    : DEFAULT_IGNORE_TEXT;
}

export function prefsForStorage(prefs: Prefs): Partial<Prefs> {
  const saved: Partial<Prefs> = { ...prefs };
  if (saved.ignoreText === DEFAULT_IGNORE_TEXT) delete saved.ignoreText;
  return saved;
}

function readPrefs(): Prefs {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}');
    return {
      ignoreText: resolveIgnoreText(saved.ignoreText),
      maxSizeKB: Number.isFinite(saved.maxSizeKB) ? saved.maxSizeKB : DEFAULT_PREFS.maxSizeKB,
      format: saved.format === 'markdown' ? 'markdown' : 'text',
      keepHistory: saved.keepHistory !== false,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

interface Loaded {
  source: LoadedSource;
  tree: TreeNode;
  gitignores: ReadonlyMap<string, string>;
}

/** All of the app's behaviour, with no markup — the UI can be redesigned without touching this. */
export function useIngest() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [rules, setRules] = useState<ManualRules>(NO_RULES);
  const [presets, setPresets] = useState<ReadonlySet<string>>(new Set());
  const [useGitignore, setUseGitignore] = useState(true);
  const [infos, setInfos] = useState<ReadonlyMap<string, FileInfo>>(new Map());
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ digest: DigestResult; from: object } | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Bumped on every load/reset so late async results for an old folder are dropped. */
  const session = useRef(0);

  // After mount, not during render: the page is prerendered without localStorage.
  const prefsReady = useRef(false);
  useEffect(() => { setPrefs(readPrefs()); }, []);
  useEffect(() => {
    if (!prefsReady.current) { prefsReady.current = true; return; }
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefsForStorage(prefs)));
    } catch { /* storage blocked: prefs last for this visit */ }
  }, [prefs]);

  const entries = loaded?.source.entries;
  const maxBytes = prefs.maxSizeKB * 1024;

  const ruleIgnored = useMemo(() => {
    if (!loaded) return new Set<string>();
    const extra = PRESETS.filter((p) => presets.has(p.id)).map((p) => p.patterns);
    return computeIgnored(loaded.source.entries, [prefs.ignoreText, ...extra].join('\n'), useGitignore ? loaded.gitignores : NO_GITIGNORES);
  }, [loaded, prefs.ignoreText, presets, useGitignore]);

  const selection = useMemo(() => computeSelection(entries ?? [], ruleIgnored, rules), [entries, ruleIgnored, rules]);

  const selected = useMemo(
    () => (entries ?? []).filter((e) => !selection.ignored.has(e.path) && !selection.struck.has(e.path)),
    [entries, selection]
  );

  /** Selected files that will really be in the output, as far as we know yet. */
  const usable = useMemo(
    () => selected.filter((e) => {
      const status = infos.get(e.path)?.status;
      return e.size <= maxBytes && !looksBinary(e.path) && status !== 'binary' && status !== 'unreadable';
    }),
    [selected, infos, maxBytes]
  );

  const summaries = useMemo(
    () => (loaded ? summarize(loaded.tree, selection, infos, maxBytes) : new Map()),
    [loaded, selection, infos, maxBytes]
  );

  // ---- token counting: one batch in flight at a time, picks up whatever is selected next ----
  const uncounted = useMemo(() => usable.filter((e) => !infos.has(e.path)), [usable, infos]);
  const latestUncounted = useRef<FileEntry[]>([]);
  const counting = useRef(false);
  useEffect(() => {
    latestUncounted.current = uncounted;
    if (counting.current || uncounted.length === 0) return;
    counting.current = true;
    const mine = session.current;
    void inspectFiles(uncounted.slice(0, COUNT_BATCH))
      .then((found) => {
        counting.current = false;
        if (mine === session.current) setInfos((prev) => new Map([...prev, ...found]));
        else if (latestUncounted.current.length) setInfos((prev) => new Map(prev)); // a new folder is waiting: run again
      })
      .catch(() => { counting.current = false; });
  }, [uncounted]);

  const estimate = useMemo(() => {
    let tokens = 0;
    let bytes = 0;
    for (const e of usable) {
      const info = infos.get(e.path);
      if (info?.status === 'text') tokens += info.tokens;
      bytes += e.size;
    }
    return { tokens, bytes, files: usable.length, pending: uncounted.length };
  }, [usable, infos, uncounted]);

  // ---- actions ----
  const reset = useCallback(() => {
    session.current++;
    setLoaded(null);
    setInfos(new Map());
    setResult(null);
    setProgress(null);
    setError(null);
    setRules(NO_RULES);
    setPresets(new Set());
    setUseGitignore(true);
  }, []);

  const load = useCallback(async (source: LoadedSource, settings?: SavedSettings) => {
    if (source.entries.length === 0) {
      setError(source.unreadable.length
        ? 'The browser could not open any file in that folder. Check its permissions, or copy it somewhere else and try again.'
        : 'No files found there. Pick the folder that holds your code.');
      return;
    }
    reset();
    const mine = session.current;
    // Files committed to a GitHub repo are tracked, so its .gitignore has nothing left to hide.
    const gitignores = source.githubUrl ? new Map<string, string>() : await collectGitignores(source.entries);
    if (mine !== session.current) return;
    if (settings) {
      setRules({ excludeText: settings.excludeText, includeText: settings.includeText, forced: new Set(settings.forced) });
      setPresets(new Set(settings.presets));
      setUseGitignore(settings.useGitignore);
    }
    setLoaded({ source, tree: buildTree(source.entries), gitignores });
  }, [reset]);

  const toggle = useCallback((node: TreeNode) => {
    if (entries) setRules((prev) => toggleNode(node, entries, ruleIgnored, prev));
  }, [entries, ruleIgnored]);

  const togglePreset = useCallback((id: string) => {
    setPresets((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }, []);

  /** Identity changes whenever the output would, which is how a digest is known to be out of date. */
  const inputs = useMemo(() => ({ selected, maxBytes, format: prefs.format }), [selected, maxBytes, prefs.format]);

  const generate = useCallback(async () => {
    if (!loaded) return;
    const mine = session.current;
    setError(null);
    setProgress({ done: 0, total: inputs.selected.length });
    try {
      const digest = await generateDigest(
        inputs.selected,
        { maxFileSizeBytes: inputs.maxBytes, format: inputs.format },
        (done, total) => { if (mine === session.current) setProgress({ done, total }); }
      );
      if (mine !== session.current) return;
      setResult({ digest, from: inputs });
      if (prefs.keepHistory) {
        const { name, handle, githubUrl } = loaded.source;
        await saveToHistory({
          name, handle, githubUrl, digest, createdAt: Date.now(),
          settings: { ...rules, forced: [...rules.forced], presets: [...presets], useGitignore },
        }).catch(() => { /* private window or disk full: the digest itself is fine */ });
      }
    } catch (err) {
      if (mine === session.current) setError(`The digest could not be built: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      if (mine === session.current) setProgress(null);
    }
  }, [loaded, inputs, prefs.keepHistory, rules, presets, useGitignore]);

  return {
    loaded, load, reset, error, setError,
    prefs, setPrefs: (patch: Partial<Prefs>) => setPrefs((p) => ({ ...p, ...patch })),
    rules, setExcludeText: (excludeText: string) => setRules((r) => ({ ...r, excludeText })),
    setIncludeText: (includeText: string) => setRules((r) => ({ ...r, includeText })),
    clearManual: () => setRules(NO_RULES),
    presets, togglePreset, useGitignore, setUseGitignore,
    selection, summaries, estimate, toggle,
    generate, progress, digest: result?.digest ?? null, isStale: !!result && result.from !== inputs,
  };
}

export type Ingest = ReturnType<typeof useIngest>;
