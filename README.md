# Codecram

Turn any local folder into one LLM-ready text file. Everything is read in your
browser; your files are never uploaded.

[gitingest](https://gitingest.com) does this for public GitHub repos. Codecram
does it for the code on your own disk: private repos, uncommitted branches,
client work, coursework. It can open public GitHub repos too.

## Features

- Pick or drop a folder, or paste a public GitHub link (branches and sub-folders work)
- Checkbox tree that stays in sync with typed exclude patterns
- Follows every `.gitignore` in the project, including nested ones
- Editable default ignore list, presets, size limit, search, "only include" patterns
- Live token estimate, and tokens per file
- Plain text or Markdown output; copy or download
- Last 10 digests kept in this browser (can be switched off); folders picked by
  clicking in Chrome or Edge can be reopened from there

## Run it

Needs Node 22.12 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run build` | Static production build into `out/` |
| `npm run start` | Serves `out/` with the same security headers as production |
| `npm run typecheck` | TypeScript check (run a build or dev once first) |
| `npm run test` | Unit and component tests |
| `npm run test:e2e` | Builds, then tests the real app in your installed Chrome |

## Deploy

On Vercel: import the repo and deploy. `vercel.json` already sets the framework,
so leave Build Command and Output Directory at their defaults. The **Root
Directory** must be the folder that contains `package.json`.

Any other static host works too: run `npm run build` and upload `out/`.
Serve it over HTTPS, at the root of a domain.

## How it is organised

```
app/         Page, layout, styles
components/  UI only
hooks/       useIngest.ts — all app state and behaviour, no markup
lib/         Core logic, no React
  entries.ts      folder picker, drag and drop -> flat file list
  github.ts       public repo -> flat file list
  selection.ts    which files are in: ignore rules, patterns, checkboxes
  read.ts         the only place file contents are read
  binary.ts       text or binary? (by content, not by the type the OS reports)
  digest.ts       builds the output
  workerClient.ts runs the heavy work in a Web Worker, with a fallback
  history.ts      recent digests in IndexedDB
tests/       Vitest
e2e/         Playwright
```

## Privacy

There is no backend. The Content-Security-Policy in `vercel.json` only allows
the page to connect to itself and, for the GitHub feature, to `api.github.com`
and `raw.githubusercontent.com`. Adding analytics later means editing that policy.

Recent digests are stored on your own device. Turn off "Keep my last 10 digests"
on a shared computer.

Token counts use OpenAI's `o200k_base` encoding. Claude and other models count
somewhat differently, so treat the number as an estimate.
