# engine: dograh

Rebrands [Dograh OSS](https://github.com/dograh-hq/dograh) (BSD-2-Clause). Facts the codemod is built on, measured on `dograh-v1.55.0`:

- UI: Next.js 15, Tailwind 4, shadcn. Theme colors are CSS variables in `ui/src/app/globals.css`. `NEXT_PUBLIC_*` values are frozen at build time, so branding is fetched at runtime.
- About 111 user-visible "Dograh" strings in the UI, about 2,000 mentions in the API (most internal).
- Logos: `ui/public/dograh-*.png`, `brand-imprint-*.svg`. Embed widget global: `window.DograhWidget`.
- Hosted dependency: `MPS_API_URL` defaults to `https://services.dograh.com` (service keys, "Approve on Dograh" flows). Removed; users bring their own provider keys.
- Telemetry: PostHog, Sentry, Reo, `ENABLE_TELEMETRY`. All off.
- Private submodules `ee` and `cloud` are never fetched (clone with `--depth 1` and no submodules).
- Team members: the open-source build lists and removes members but leaves adding them and changing roles to its paid edition. Our routes (`overlay/api/routes/rb_members.py`) add both, with upstream's own database calls and role rules; Settings > Team gets an Add member form.

| Folder | Contents |
|---|---|
| `engine.json` | Manifest: upstream tag, requirements, services to run (read by `install.sh`, `finish.sh`, the codemod runner and `build/build.sh`) |
| `compose.yaml`, `Caddyfile` | The engine's services and how Caddy routes them |
| `codemod/` | `rules.json` and `overlay/` (UI pages, navigation, shared parts, engine CSS; backend routes) |
| `hooks/` | `prepare`, `apply-brand`, `create-admin`, `close-signup`, `upgrade` |
| `build/` | Dockerfiles for the API and UI images; `build.sh` also builds the wizard image at the same tag |
