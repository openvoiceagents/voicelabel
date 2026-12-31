# AGENTS.md

The guide for AI coding agents (and the people working with them) in this repository.
Read it fully before changing anything. Sections 1 and 2 apply to every task; the rest
is reference.

Contents

1. [What this repository is](#1-what-this-repository-is)
2. [Guardrails](#2-guardrails)
3. [How it works, end to end](#3-how-it-works-end-to-end)
4. [Repository map](#4-repository-map)
5. [Working on the code](#5-working-on-the-code)
6. [Recipes](#6-recipes)
7. [Tests](#7-tests)
8. [Helping someone install or run a platform](#8-helping-someone-install-or-run-a-platform)
9. [Style](#9-style)

---

## 1. What this repository is

Voicelabel is a free, open-source (Apache-2.0) tool that rebrands open-source voice AI
platforms, called **engines** here (Dograh today; LiveKit in progress). An owner runs one
command on their own server, fills in a browser wizard, and gets the platform under their
own name, logo, colors, look and domain.

It is **not** a hosted service. It sells nothing, hosts nothing, and a branded platform
never calls the upstream vendor's hosted services or telemetry.

Who uses it:

| Person | What they need from you |
|---|---|
| **Owner** | Installs a branded platform on a server. Not a developer; wants plain steps. |
| **Contributor** | Changes the tool: codemod rules, looks, installer, a new engine. |
| **Platform user** | Uses the owner's branded platform. Never sees this repository. |

## 2. Guardrails

These are hard rules. If a task seems to need breaking one, stop and ask the person you
are working with.

### Never

- **Never make vendor services reachable.** No upstream telemetry, analytics, tunnels,
  hosted model keys or "phone home" calls may work by default. The codemod blanks them
  (`literal_replacements`, `url_rewrites` with `"to": "none"`, `function_prelude`), and
  `RB_ALLOW_VENDOR_SERVICES` stays `false`. LiveKit's agent program builds every speech
  and language service from its plugin with the owner's own key (a bare model name would
  go through LiveKit's hosted gateway), clears the hosted-logs and observability settings,
  and refuses a `*.livekit.cloud` server.
- **Never turn public sign-up back on by default.** A branded platform is one owner's
  private workspace, often on a public address. The setup wizard creates the admin, then
  the engine's `close-signup` hook turns public sign-up off (Dograh: `ENABLE_SIGNUP=false`),
  the API refuses new accounts, and the sign-in page shows no sign-up link; the sign-up
  page sends people to sign-in. Every new engine must do the same. People join through
  the admin instead: on Dograh, Settings > Team > Add member (our own routes in
  `engines/dograh/codemod/overlay/api/routes/rb_members.py`, since the open-source build
  leaves adding members and changing roles to its paid edition). Turning sign-up on would
  give each person a separate, empty workspace, not a seat in the admin's.
- **Never silence the guard by widening it.** Do not loosen `name_pattern`, add broad
  `guard.exclude` globs, or allowlist a hit without a specific `why`. Fix the leak. The
  same goes for the security scan (`core/security/allow.json`): fix the code first, and
  allowlist only what you have checked is safe, saying why.
- **Never expose secrets.** They live only in `/opt/voice-platform/.env` (mode 600) and
  files only root or the service user can read. Never print, log, commit or paste them,
  and never put them in a URL. The one exception is the one-time setup link, which the
  installer prints once.
- **Never edit generated files.** Change their sources instead:

  | Generated | Source | Regenerate with |
  |---|---|---|
  | `src/rb/looks.css`, `elements.css`, `looks.gen.ts`, `brand.schema.ts` in the UI | `core/runtime/next/looks/`, `core/brand/schema.json` | `npm run rebrand -- <engine>` |
  | `core/runtime/next/src/rb/glyphs.ts` and the export list in `icons.tsx` | `core/runtime/next/icons/iconmap.json` | `node core/runtime/next/icons/generate.cjs` |
  | everything in `.work/` | upstream checkouts and codemod output | the codemod |

- **Never commit `.work/`**, `.env` files, test passwords or images built on a laptop.
- **Never push, publish, release, or make the repository or its packages public** without
  the maintainer's explicit go-ahead for that action. Ask every time; one yes is not a
  standing permission.
- **Never overwrite a published image tag.** Raise `release` in the engine's `engine.json`.
- **Never run destructive commands on someone's platform** (`docker compose down -v`,
  deleting `/opt/voice-platform`, dropping the database, removing the brand volume)
  without saying exactly what will be lost and getting a yes. `down -v` deletes every
  agent, call and recording. Test installs use their own folder with a name no other
  install uses: Docker names the project after the folder's last part, so two folders
  both called `voice-platform` share containers and volumes (see section 8).
- **Never sign in to, change or delete anything on a cloud account or server** the person
  did not ask you to touch.
- **Never add a dependency** for something the standard library or an existing module
  already does. The installer and wizard use only POSIX `sh` and the Python standard
  library; the codemod uses only `ts-morph`.
- **Never import `react-icons` in app code, or Lucide icons from anywhere but
  `lucide-react`.** The codemod points `lucide-react` at `@/rb/icons`, which draws each
  look's icon family.

### Always

- **Engine boundary.** `core/` must not name an engine or depend on an engine's file
  layout. It reads `engines/<id>/engine.json`, `codemod/rules.json` and the hooks.
- **Every rule says why.** Every `replace_code`, `render_nothing`, `remove_elements`,
  `remove_array_items`, `literal_replacements`, `function_prelude`, guard allowlist entry
  and `nav_check.skip` entry carries a `why`. `npm test` fails without one.
- **One source for the brand record:** `core/brand/schema.json`. Do not write a second
  validator; `core/runtime/next/src/rb/schema.ts` and `core/wizard/server.py` read it.
- **Keep it small.** No dead code, no duplicated helpers. Delete what a change makes unused.
- **Test what you change.** Run `npm test`, and for UI or codemod changes also rebrand,
  guard and type-check (section 5). Report failures as they are; do not claim a check
  passed if you did not run it.
- **Keep the license notices.** Upstream licenses go in `NOTICE` and
  `THIRD_PARTY_NOTICES.md`, and the images copy them to `/licenses/`.
- **Plain language** in everything a person reads, and call AI phone assistants
  "agents", never "bots".

## 3. How it works, end to end

```
upstream tag ──► codemod ──► guard ──► image build ──► install.sh ──► setup wizard ──► branded platform
 (.work/<id>)   (rules.json)  (no name   (local/<id>-*)  (any Ubuntu    (name, logo,      (brand read at
                              leaks)                      server)        color, look,      runtime from
                                                                         admin, domain)    brand.json)
```

1. **Codemod** (`core/codemod/rebrand.mjs --engine <id>`) copies the pinned upstream
   checkout from `.work/<id>` to `.work/<id>-rb` and applies the engine's
   `codemod/rules.json`:
   - copies the runtime brand layer (`core/runtime/<runtime>/src`) into the UI and runs
     its `build.mjs` (looks, look list, brand schema);
   - file rules (`file-rules.mjs`): whole-file overlays, text files, deletions, exact
     code swaps that fail loudly when upstream changes, import rewrites;
   - AST rewrites of the UI (`next-transform.mjs` for text, URLs, tokens and metadata,
     `next-structure.mjs` for hiding components and removing elements or array items);
   - `nav_check`: fails when upstream's navigation links to a page ours does not list;
   - the Python backend (`python-transform.py`): wraps user-facing strings in
     `_rb(...)`, replaces vendor endpoints, adds function preludes.
2. **Guard** (`core/guard/guard.mjs`) scans the output for the upstream name and fails
   unless each hit is allowlisted with a reason.
3. **Images** (`engines/<id>/build/build.sh`) builds `local/<id>-api`, `local/<id>-ui`
   and `local/setup-wizard`, tagged `<upstream>-rb.<release>`. CI publishes them to
   `ghcr.io/openvoiceagents/voicelabel/...` from `main`.
4. **Install** (`install.sh`) checks the server, writes `/opt/voice-platform/.env`,
   runs the engine's `prepare` hook, starts the wizard behind Caddy and prints a one-time
   setup link. `core/installer/finish.sh` pulls and starts the platform in the background.
5. **Wizard** (`core/wizard/server.py`) validates the form against the brand schema,
   then runs the engine's hooks: `apply-brand`, `create-admin`, `close-signup` (no
   public sign-up after the admin exists; see Guardrails). Caddy switches from the
   wizard to the platform.
6. **Runtime brand.** The UI reads `brand.json` from the brand volume on every request
   (cached 3 s): name, color, look, theme, links. Changing the brand in Settings >
   Branding needs no rebuild. The platform serves a `robots.txt` that keeps search
   engines out, since it is a private workspace.

## 4. Repository map

| Path | What it holds | Read first |
|---|---|---|
| `install.sh` | The one-line installer: checks, `.env`, wizard, upgrade in place | its header comment |
| `core/brand/schema.json` | The brand record: fields, limits, owner theme, error messages | itself |
| `core/codemod/` | `rebrand.mjs` (runner), `file-rules.mjs`, `next-transform.mjs`, `next-structure.mjs`, `python-transform.py`, `python.mjs`; tests in `test/` | `core/README.md` |
| `core/guard/` | `guard.mjs` (UI) and `py_strings.py` (backend) | `core/guard/README.md` |
| `core/runtime/next/` | Brand layer copied into a Next.js UI: `looks/` (one folder per look), `build.mjs`, `icons/`, `src/rb/` (brand, schema, theme, icons, RbHead, and `screens/`: Branding, Pages and Design for every engine), `src/app/` (brand API, assets, robots.txt) | `core/runtime/next/README.md`, `looks/README.md` |
| `core/runtime/python/` | `rb_brand.py`, copied into a Python backend | its docstring |
| `core/wizard/` | Setup wizard: standard-library Python server, one HTML form | `core/wizard/README.md` |
| `core/installer/` | Compose file for the proxy and wizard, `finish.sh`, `lib.sh`, `smoke.sh`, tests | `core/installer/README.md` |
| `core/test.sh` | Runs every unit test suite and the security scan (`npm test`) | itself |
| `core/security/` | `scan.mjs`: secrets and key files (ed25519 keys flagged), risky code (raw HTML, eval, shell strings, TLS off, piping downloads to a shell), console API routes that check no access. Exceptions go in `allow.json`, each with a `why` | its header comment |
| `engines/<id>/` | One upstream: `engine.json`, `compose.yaml`, `Caddyfile`, `codemod/` (rules and overlay files), `hooks/`, `build/` | `docs/adding-an-engine.md`, `engines/<id>/README.md` |
| `engines/livekit/console/`, `agent/` | LiveKit has no open-source dashboard, so the UI is our own Next.js console (`"ui": {"source": "engine"}`). `agent/` is the Python program that answers calls; it reads each agent's settings and keys from the console's `/api/worker/` routes with `AGENT_TOKEN` | `engines/livekit/README.md` |
| `deploy/` | AWS, Azure and Google Cloud: create a VM and call `install.sh`, nothing else. Each `deploy.sh` waits until the platform answers before printing the link; with `RB_PROGRESS` set it prints `@step` and `@result` lines that the `voicelabel` package draws | `deploy/README.md` |
| `cli/` | The `voicelabel` PyPI package: a guided terminal setup (menus, checks, live steps, saved link, delete) that runs the `deploy/` scripts. Standard library only, Python 3.9+. Published by `publish-cli.yml` on a `cli-v*` tag | `cli/README.md` |
| `docs/` | `faq.md` (questions people search for; each answer under its own heading), `hosting.md`, `adding-an-engine.md`, `media/` (the README's install GIFs: re-record them when the CLI, a deploy script, the installer's output or the setup page changes what people see) | |
| `.github/workflows/` | `build.yml` (tests, rebrand, build, install, smoke test, publish), `watch-upstream.yml` (weekly upstream check) | `.github/workflows/README.md` |
| `.work/` | Upstream checkouts and build output. Not committed. | |

## 5. Working on the code

Set up once:

```bash
git clone --depth 1 --branch dograh-v1.55.0 https://github.com/dograh-hq/dograh.git .work/dograh
npm install
```

Before you call a change done, run what applies:

| You changed | Run | Must show |
|---|---|---|
| anything | `npm test` | every suite passes |
| codemod, rules, overlays, runtime, looks | `npm run rebrand -- dograh` | `"problems": []` |
| the same | `npm run guard -- dograh` | `0 failing` |
| the same | `(cd .work/dograh-rb/ui && npx tsc --noEmit -p .)` | no errors |
| images, Dockerfiles, hooks, installer | `engines/dograh/build/build.sh`, then a test install (section 8) | healthy platform, sign-in shows the brand |
| UI you can see | `npm run test:ui` against a test install (section 7), then open it and look at every look, light and dark | every browser test passes |

CI runs the same: `npm test`, then per engine rebrand, guard, build (the UI's production
build checks types), a fresh install on the runner, `core/installer/smoke.sh` and the
browser tests, then the upgrade test (install the newest published release, seed owner data
with `engines/<id>/test/upgrade_data.py`, update to the new build, check the data, brand and
closed sign-up), then publishes from `main`. It keeps the UI's installed packages between runs; changes to docs alone skip it, and a weekly run builds with
no caches.

Commits: small and focused, with a message that says why. Do not add AI co-author or
"generated by" lines unless the maintainer asks for them.

## 6. Recipes

**Change a UI screen.** Prefer an overlay file under `engines/<id>/codemod/overlay/`
registered in `rules.json` (`replace_files` for an upstream file, `add_files` for a new
file or folder) over many small patches. Use `replace_code` for a one-line change: it
fails loudly when upstream changes the snippet, which is the point. Break large screens
into components under `overlay/ui/src/components/rb/`.

**Change navigation.** `engines/dograh/codemod/overlay/ui/src/components/rb/nav.ts` is
one list for every look. When the codemod reports `nav_check`, upstream added a page:
add it to `nav.ts`, or to `nav_check.skip` in `rules.json` with a reason. Each page and
group has an `id` that owners' page settings (`brand.nav`, Settings > Pages) refer to:
never rename an id, or owners lose their changes for that page. Mark `locked: true` what
owners must not hide (Home, where hidden pages lead, and the pages that undo changes).
`core/runtime/next/src/rb/pages.ts` applies the settings and knows nothing about engines.

**Change or add a look.** One folder per look in `core/runtime/next/looks/`: `look.json`
(name, summary, icon family, shell layout, tokens for light and dark), `shell.css`,
`parts.css`. Follow `looks/README.md`: selectors start with `html[data-rb-look="<id>"]`,
corners use `var(--radius)`. Nothing else lists the looks; the wizard, the Branding page
and the validators read the folders. Styles for one engine's own markup go in that
engine's `overlay/ui/src/rb/upstream.css`.

**Change what owners can theme.** Add the field to `theme` or `$defs.palette` in
`core/brand/schema.json` (with `description` and `x-error`), then turn it into CSS in
`core/runtime/next/src/rb/theme.ts`. Palette colors appear on the Branding page by
themselves; other theme fields need a control in
`core/runtime/next/src/rb/screens/ThemePanel.tsx`. Add tests in
`core/runtime/next/test/`.

**Change the brand record.** Edit `core/brand/schema.json` only, keeping to the keywords
its description lists. Then update the form that writes the field (wizard
`index.html`/`app.js`, Branding page) and, if engines must apply it, their
`apply-brand` hooks.

**Add or change an icon.** Edit `core/runtime/next/icons/iconmap.json`, then run
`node core/runtime/next/icons/generate.cjs` from a folder with `react-icons@5.7.0`
installed.

**Ship a change to an engine's images.** Raise `release` in its `engine.json`.

**Move to a new upstream release.** Usually the weekly pull request does it; it opens an
issue instead when the rebrand fails, upstream's compose file changed images, services or
settings, or the upgrade test fails. By hand: carry any compose change over to the engine's
`compose.yaml`, change `upstream.pinned_tag`, set `release` to 1, re-clone into `.work/`, and
fix what the codemod and guard report. Never skip a reported problem.

**Change the brand record or the database an engine of ours owns.** Owners' existing data
must keep working after they update: a new brand field is optional with a default (a test
checks `required`), and a new LiveKit console table or column is a new migration entry, never
an edit to a shipped one.

**Add an engine.** Follow `docs/adding-an-engine.md`. The engine tests in
`core/codemod/test/engines.test.mjs` check its manifest, hooks and rules.

**Installer and hooks.** POSIX `sh` with `set -eu`; shared helpers in
`core/installer/lib.sh`. Hooks read JSON on stdin and print JSON. Re-running must be
safe: keep existing secrets (`keep`), write files atomically.

**Cloud templates.** `deploy/<cloud>/` only creates a VM, opens ports and runs
`install.sh`. No platform logic there. Print progress with `step` and the outcome with
`finish`, so the `voicelabel` package keeps drawing it; `cli/test/` runs the AWS script
against a fake `aws`.

**Release the voicelabel package.** Raise `__version__` in `cli/voicelabel/__init__.py`,
then push a matching `cli-v<version>` tag (with the maintainer's go-ahead).

## 7. Tests

`npm test` runs `core/test.sh`: Node 22.18+ (TypeScript runs directly) and Python 3.10+,
no network, about ten seconds.

| Suite | Covers |
|---|---|
| `core/codemod/test/codemod.test.mjs` | file rules, `nav_check`, text and structure rewrites on small fixture trees |
| `core/codemod/test/engines.test.mjs` | every engine: manifest, executable hooks, overlay files exist, every rule has a `why` |
| `core/codemod/test/test_python_transform.py` | backend codemod, backend guard, `rb_brand.py` |
| `core/runtime/next/test/runtime.test.mjs` | look folders and their checks, the brand schema validator, theme CSS, the brand loader |
| `core/wizard/test/test_server.py` | wizard validation, look list, setup-link cookie, origin check, robots.txt |
| `core/security/test/scan.test.mjs` | every security rule on a small tree, and that allowlist entries need a reason and a match |
| `core/installer/test/lib.test.sh` | every shell script parses, `lib.sh` helpers, engines' `prepare` hooks (Docker stubbed) |
| `engines/<id>/test/*.test.mjs`, `test_*.py` | an engine's own code: for LiveKit, the console's data layer and the agent program's service mapping |
| `engines/<id>/test/upgrade_data.py` | run by CI only, around an update: `seed` owner data on the published release, `check` it on the new build |

Add a test next to the code you change. Tests build their own temporary folders; never
point them at `/opt/voice-platform` or a real brand folder.

**Browser tests** (`npm run test:ui`, Playwright, `engines/<id>/test/*.spec.mjs`) drive a
running platform: every look's shell and main pages with no upstream name and no script
errors, the Branding page (theme preview, save, export and import, refused bad values),
the Pages page (preview, save, every look, hidden pages sent to Home, reset),
custom CSS, the Design page and dark mode. They sign in as the admin, change the brand
and put it back, so run them only against a test install:

```bash
npx playwright install chromium-headless-shell   # once
RB_UI_URL=http://localhost RB_UI_EMAIL=owner@example.com RB_UI_PASSWORD=... npm run test:ui
```

Take the password from the environment, never from a file in the repository. Without
`RB_UI_EMAIL` and `RB_UI_PASSWORD` the tests are skipped. On failure, CI keeps the report,
screenshots and traces as the `playwright-<engine>` artifact.

## 8. Helping someone install or run a platform

1. **Server:** Ubuntu 22.04 or 24.04, at least 4 vCPU and 8 GB RAM, a public IPv4, and
   ports TCP 80, 443, 3478, 5349 and UDP 443, 3478, 5349, 49152-49200 open. On AWS,
   Azure or Google Cloud, one line in that cloud's browser terminal does it: see
   `deploy/README.md`.
2. **Install:** `curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/install.sh | sudo sh`.
   Options are in the header of `install.sh` (`--domain`, `--ip`, `--yes`, `--setup-token`).
3. **Setup link:** they open the printed link and fill in the wizard. Tell them the link
   is a secret: anyone who has it can create the admin account.
4. **Domain:** point an A record at the server's IP, then enter the domain in the wizard,
   or re-run the installer with `--domain`.
5. **Upgrade:** re-running the installer upgrades in place and keeps data and branding.
6. **Branding later:** Settings > Branding (name, logo, color, look, advanced theme,
   custom CSS), Settings > Pages (order, rename or hide pages) and Settings > Design
   (every part in the current theme). No rebuild.
7. **When something is wrong:** the log is `/opt/voice-platform/state/install.log`;
   services: `cd /opt/voice-platform && docker compose ps` and `docker compose logs <service>`.
   Read before restarting, and never use `down -v` (it deletes all data).
8. **Adding people:** there is no public sign-up page on purpose (see Guardrails). The
   admin adds people in Settings > Team > Add member: email, role and a starting password
   to pass on privately; the person changes it under Account. Roles are changed and people
   removed on the same page. Do not tell owners to set `ENABLE_SIGNUP=true`: anyone who
   can reach the address could then make an account, each in its own separate workspace.
9. **Test installs:** use their own folder whose last part is unique
   (`--dir /tmp/rb-test-livekit`, not another `.../voice-platform`): Docker names the
   project after it, so a unique name keeps a test install's containers and volumes apart
   from every other platform on the machine.

## 9. Style

- **Shell:** POSIX `sh`, `set -eu`, quote every variable, helpers from `lib.sh`.
- **Python:** standard library only, `python3 -I`, type hints, small functions.
- **JavaScript and TypeScript:** ES modules, plain functions; React components small and
  in their own files; no classes where a function does.
- **CSS:** look rules under `html[data-rb-look="<id>"]`, colors from tokens, corners from
  `--radius`. No colors hard-coded in components.
- **Comments:** say why, not what. Every file starts with a short comment on what it is for.
- **Text people read:** short sentences, no jargon, "agents" not "bots", errors that say
  what to do next.
