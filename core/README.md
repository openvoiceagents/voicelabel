# core

Everything that does not depend on which engine is being rebranded. Engine-specific names, paths and logic live in `engines/<id>/`; core reads them from the engine's `engine.json`, `codemod/rules.json` and hooks.

| Module | Job |
|---|---|
| `codemod/` | `rebrand.mjs --engine <id>` applies an engine's rules: file overlays and exact code swaps (`file-rules.mjs`), AST rewrites of text (`next-transform.mjs`) and structure (`next-structure.mjs`), the backend (the same file overlays and code swaps, then `python-transform.py`). Tests in `test/` |
| `runtime/next/` | Brand code copied into a Next.js UI: brand loading and validation, owner theme overrides, the looks (`looks/`, one folder each, built by `build.mjs`), look-aware icons (`icons/` generates them) |
| `runtime/python/` | Brand helper copied into a Python backend (`_rb`, `_rb_url`) |
| `guard/` | Fails a build when an engine's original name is still visible and not allowlisted with a reason |
| `brand/` | The brand record schema every engine honours |
| `installer/` | Shared install pieces: `lib.sh`, `finish.sh`, the Caddy and wizard compose file, the setup-phase Caddyfile. Entry point: `/install.sh` |
| `wizard/` | The browser setup wizard shown on first run |
