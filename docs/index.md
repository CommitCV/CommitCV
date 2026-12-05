# CommitCV

CommitCV is a local-first resume editor. Resume data stays in your browser
unless you explicitly connect a git repository.

```mermaid
flowchart TD
    editor[Editor] --> draft[Zustand draft]
    draft --> local[Browser IndexedDB & draft storage]
    draft --> typst[Typst WASM Web Worker]
    draft --> git[Git client]
    git --> proxy[Server git CORS proxy]
    proxy --> repo[HTTPS git repository]
```

## Start locally

```bash
pnpm install
pnpm dev
```

The production server (`pnpm build && pnpm server`) serves the Vite build,
injects public runtime settings from the environment, and exposes the git
provider OAuth and git CORS proxy routes. Copy `.env.example` to `.env` before
enabling provider sign-in or analytics.

## Next

- [Editor workflow](editor.md)
- [Resume schema](schema.md)
- [Resume library](library.md)
- [Local storage](local-storage.md)
- [Remote storage](remote-storage.md)
- [Git client](git-sync.md)
- [Typst preview](typst-wasm.md)
- [Testing](testing.md)
