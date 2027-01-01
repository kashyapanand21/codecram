/**
 * Never listed at all — these can hold 100k+ files and would freeze the tab.
 * Kept deliberately short: anything that might be real source (build/, dist/,
 * out/ …) belongs in DEFAULT_IGNORE_TEXT, where the user can switch it back on.
 */
export const HARD_IGNORE_DIRS = new Set([
  '.git', 'node_modules', '.next', '.nuxt', '.svelte-kit', '.turbo', '.venv', 'venv', '__pycache__', '.gradle',
]);

export function isHardIgnoredName(name: string): boolean {
  return HARD_IGNORE_DIRS.has(name);
}

/** True when a folder *inside* the chosen one is junk. The chosen folder's own name never counts. */
export function isHardIgnored(path: string): boolean {
  return path.split('/').slice(1, -1).some(isHardIgnoredName);
}

/** Editable in the UI. Same syntax as .gitignore. */
export const DEFAULT_IGNORE_TEXT = `# build output
dist/
build/
out/
target/
coverage/
*.min.js
*.min.css
*.map

# lockfiles
*.lock
package-lock.json
pnpm-lock.yaml
bun.lockb

# secrets
.env
.env.*
!.env.example
*.pem
*.key
*.p12
*.pfx
*.jks
*.keystore
id_rsa
id_ed25519
id_ecdsa
.npmrc
.netrc
.pypirc
.envrc
*.tfvars
*.tfstate
credentials.json
service-account*.json

# images, fonts, media, archives
*.png
*.jpg
*.jpeg
*.gif
*.webp
*.avif
*.svg
*.ico
*.woff
*.woff2
*.ttf
*.otf
*.eot
*.mp3
*.mp4
*.mov
*.zip
*.tar
*.gz
*.pdf

# clutter
.DS_Store
Thumbs.db
*.log
*.tsbuildinfo
`;

export interface Preset { id: string; label: string; patterns: string }

export const PRESETS: Preset[] = [
  { id: 'node', label: 'Node app', patterns: 'public/\nstorybook-static/\n.vercel/\n.cache/\nnext-env.d.ts\n*.snap' },
  { id: 'python', label: 'Python', patterns: '*.pyc\n*.egg-info/\n.pytest_cache/\n.mypy_cache/\n.ruff_cache/\n.ipynb_checkpoints/\n.tox/\nmigrations/\n*.csv\n*.parquet' },
  { id: 'monorepo', label: 'Monorepo', patterns: '.nx/\n.yarn/\n.changeset/\nCHANGELOG.md\n**/fixtures/' },
  { id: 'no-tests', label: 'Skip tests', patterns: 'test/\ntests/\n__tests__/\ne2e/\n*.test.*\n*.spec.*\ntest_*.py\n*_test.go' },
  { id: 'no-docs', label: 'Skip docs', patterns: 'docs/\n*.md\n*.mdx\n*.rst' },
];
