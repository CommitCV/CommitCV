# CommitCV

CommitCV is a private, local-first resume editor. Resumes stay in your browser
and compile to PDF locally with Typst WebAssembly — nothing is sent to a
rendering service. Optionally connect any HTTPS git repository to version
control your resumes as commits.

## Features

- **In-browser Typst WASM compiler** — live multi-page preview and PDF,
  standalone Typst (`.typ`), and JSON export in a Web Worker.
- **Structured visual editor** — toggleable sections, nested sections, inline
  formatting, drag-and-drop reordering, and undo/redo history.
- **Local resume library** — compressed storage in IndexedDB with cached
  thumbnails, persistent storage requests, and legacy CommitCV import.
- **Git version control** — connect any HTTPS git host via OAuth (GitHub App,
  GitLab, Codeberg/Forgejo, Gitea) or an access token. Autosaves to session
  branches, squashes into descriptive commits, merges remote changes, and
  supports per-file version history and restore.
- **Single-image server** — Node/Hono server providing OAuth sign-in, a
  locked-down git CORS proxy, strict CSP, and runtime client configuration.

Built with Vite, React, TypeScript, and Tailwind CSS v4.

## Getting Started

Requires Node.js 24+ and pnpm 10+.

```bash
pnpm install
pnpm dev
```

Open the local Vite URL printed in the terminal. Local editing and PDF export
work without a backend server.

### Production Server

Build the frontend and start the Node server:

```bash
pnpm build
pnpm server
```

The server serves `dist/`, injects public runtime settings from the
environment, and exposes `/api/oauth` and `/api/git-proxy`. Copy `.env.example`
to `.env` to configure git provider sign-in, proxy limits, templates, or
analytics.

### Docker

```bash
docker build -t commitcv .
docker run -p 8787:8787 --env-file .env commitcv
```

## Checks

```bash
pnpm lint
pnpm test
pnpm build
pnpm test:e2e
```

## Documentation

Read the [project documentation](docs/index.md), or preview it locally with
MkDocs:

```bash
mkdocs serve
```

- [Editor](docs/editor.md) — sections, formatting, history, and export
- [Resume library](docs/library.md) — local and remote resume management
- [Local storage](docs/local-storage.md) — IndexedDB, compression, and thumbnails
- [Remote storage](docs/remote-storage.md) — git CORS proxy and server limits
- [Git client](docs/git-sync.md) — OAuth, session branches, conflicts, and runtime config
- [Typst preview](docs/typst-wasm.md) — Web Worker compilation and fonts
- [Changelog](docs/changelog.md) — release notes

## License

Licensed under the GNU General Public License v3.0 (GPLv3).
