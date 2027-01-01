import { isHardIgnored } from './defaultIgnore';
import type { LoadedSource } from './types';

export interface RepoRef { owner: string; repo: string; /** Everything after /tree/ — branch and sub-folder, still joined. */ rest: string[] }

/** Accepts "owner/repo", "github.com/owner/repo" and ".../tree/branch/sub/folder". */
export function parseGitHubUrl(input: string): RepoRef | null {
  const path = input.trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
  const [owner, rawRepo, kind, ...rest] = path.split('/');
  const repo = rawRepo?.replace(/\.git$/, '');
  const valid = /^[\w.-]+$/;
  if (!owner || !repo || !valid.test(owner) || !valid.test(repo)) return null;
  if (kind && kind !== 'tree') return null;
  return { owner, repo, rest: rest.map(safeDecode) };
}

function safeDecode(s: string) {
  try { return decodeURIComponent(s); } catch { return s; }
}

const encodePath = (p: string) => p.split('/').map(encodeURIComponent).join('/');

async function api<T>(path: string): Promise<T | null> {
  let res: Response;
  try {
    res = await fetch(`https://api.github.com${path}`, { headers: { Accept: 'application/vnd.github+json' } });
  } catch {
    throw new Error('Could not reach GitHub. Check your connection and try again.');
  }
  if (res.ok) return res.json() as Promise<T>;
  if (res.status === 404 || res.status === 409 || res.status === 422) return null;
  if (res.status === 403 || res.status === 429) {
    throw new Error('GitHub is limiting requests from your network (60 an hour without an account). Try again later, or clone the repo and open the folder.');
  }
  throw new Error(`GitHub answered with an error (${res.status}). Try again in a moment.`);
}

interface GitTree { truncated: boolean; tree: { path: string; type: string; mode: string; size?: number; sha?: string }[] }

/** Runs in the browser: requests go straight to GitHub, through nobody else. */
export async function fromGitHub(input: string): Promise<LoadedSource> {
  const ref = parseGitHubUrl(input);
  if (!ref) throw new Error('That does not look like a GitHub repo. Try owner/repo or a github.com link.');
  const base = `/repos/${encodeURIComponent(ref.owner)}/${encodeURIComponent(ref.repo)}`;

  let branch = '';
  let folder = '';
  let listing: GitTree | null = null;
  if (ref.rest.length === 0) {
    const info = await api<{ default_branch: string }>(base);
    if (!info) throw new Error('Repo not found. It may be private — if so, open your local copy instead.');
    branch = info.default_branch;
    listing = await api<GitTree>(`${base}/git/trees/${encodeURIComponent(branch)}?recursive=1`);
  } else {
    // Branch names may contain slashes, so try "feature", then "feature/x", …
    for (let n = 1; n <= Math.min(ref.rest.length, 4) && !listing; n++) {
      branch = ref.rest.slice(0, n).join('/');
      folder = ref.rest.slice(n).join('/');
      listing = await api<GitTree>(`${base}/git/trees/${encodeURIComponent(branch)}?recursive=1`);
    }
  }
  if (!listing) throw new Error('No files found there. Check the repo and branch name.');

  const prefix = folder ? `${folder}/` : '';
  const entries = listing.tree
    .filter((f) => f.type === 'blob' && f.mode !== '120000' && f.path.startsWith(prefix))
    .map((f) => ({
      path: `${ref.repo}/${f.path}`,
      size: f.size ?? 0,
      sha: f.sha,
      url: `https://raw.githubusercontent.com/${ref.owner}/${ref.repo}/${encodePath(branch)}/${encodePath(f.path)}`,
    }))
    .filter((e) => !isHardIgnored(e.path));

  return {
    name: `${ref.owner}/${ref.repo}`,
    entries,
    unreadable: [],
    githubUrl: input.trim(),
    notice: listing.truncated ? 'This repo is so large that GitHub only listed part of it. Open a sub-folder link, or a local clone, for everything.' : undefined,
  };
}
