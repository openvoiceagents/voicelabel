# dograh codemod

Turns a clean checkout of `upstream.pinned_tag` into a brand-neutral tree.

```bash
git clone --depth 1 --branch dograh-v1.55.0 https://github.com/dograh-hq/dograh.git .work/dograh
npm install
npm run rebrand -- dograh  # writes .work/dograh-rb and codemod-report.json
npm run guard -- dograh    # exits 1 if the old brand is visible and not allowlisted
```

The shared runner `core/codemod/rebrand.mjs` copies the upstream UI, adds `core/runtime/next`, applies this folder's `rules.json` (paths in it are relative to this folder), then runs the AST transforms. Nothing in the runner is specific to Dograh.

## rules.json

### `ui` (Next.js, `core/codemod/next-transform.mjs`)

| Key | Effect |
|---|---|
| `name_pattern` | Visible text matching it becomes `brandName()` (strings, templates, JSX text, `metadata` exports) |
| `token_rewrites` | Exact renames inside strings: widget global → `brandWidgetGlobal()`, widget ids and attributes, Enterprise/Community edition wording |
| `url_rewrites` | Upstream URLs become `brandUrl(kind, path)`; `"to": "none"` blanks a vendor endpoint |
| `replace_code` | Exact snippet swaps, failing when upstream changed the snippet; `imports` adds import lines. Used for the builder gate, provider list, public paths, update check, settings link, and the look-driven app shell (Glass sidebar, Material rail, Swiss top bar, default theme) |
| `import_rewrites` | Points every import of a package at our module. `lucide-react` goes to `@/rb/icons`, so each look draws its own icon set everywhere |
| `render_nothing` | Components that render nothing (star badge, lead capture, enterprise pitch, event banner, "Ask Dograh") |
| `remove_elements` / `remove_array_items` | JSX elements and array entries removed by the text they contain |
| `replace_files` / `add_files` | Files or whole folders from `overlay/`: side panel, navigation (`components/rb/nav.ts`), rail and top bar, sign-in and home pages, shared parts, settings pages that show the shared screens (`app/settings/{branding,pages,design}`) and the adapter they use (`components/rb/host.ts`), engine CSS (`rb/upstream.css`), widget route, 404 for vendor-only pages |
| `text_files` | Plain-text rewrites of non-TS files (the embed widget script) |
| `delete_files` | Upstream logo, favicon and watermark files, and the tests of upstream pages this build replaces |
| `nav_check` | Every page upstream's navigation (`upstream`) links to must be in ours (`ours`) or in `skip` with a reason. A new upstream page fails the run, so it never ends up reachable only by URL; a `skip` entry upstream no longer has fails too |
| `runtime_config` | Engine facts for the runtime layer: auth cookie, access endpoint, owner permission, backend URL |

### `api` (Python, `core/codemod/python-transform.py`, needs Python 3.10+)

| Key | Effect |
|---|---|
| `name_pattern` / `skip_regex` | User-facing strings naming Dograh are wrapped in `_rb(...)` (brand name at runtime); docstrings, log calls and skipped patterns are left alone |
| `docs_prefix` | Docs links are wrapped in `_rb_url(...)`, which follows the owner's `docs_url` |
| `token_rewrites` | Exact renames (widget snippet, webhook header names) |
| `literal_replacements` | Safe defaults: hosted-service URL unreachable, telemetry off |
| `function_prelude` | Code at the top of a function: skip the vendor-managed model key and SIP on signup |
| `add_files` / `replace_code` | As in `ui`, applied before the Python codemod: our member routes (`overlay/api/routes/rb_members.py`) and the line that registers them |

### `guard`

`patterns` define a leak; `allow` lists each accepted exception with a reason. It scans UI source, `public/`, CSS, and backend strings not wrapped in `_rb`/`_rb_url`.

## What this build turns off

Dograh's hosted services are not used. With them go four Dograh-hosted features: the natural-language agent builder (agents are built on the canvas), Dograh-hosted models (owners bring their own provider keys), knowledge-base document processing, and transcription of uploaded recordings. Setting `RB_ALLOW_VENDOR_SERVICES=true` and `MPS_API_URL` re-enables the backend side for owners who have a Dograh account.
