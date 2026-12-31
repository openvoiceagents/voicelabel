# Adding an engine

An engine is an open-source voice AI platform this tool can rebrand. The installer, wizard, brand schema, codemod runner, runtime brand layer and guard are shared (`core/`); an engine supplies only what is specific to its upstream, all inside `engines/<id>/`.

## What qualifies

The upstream must be **open source and self-hostable**, under a license that allows modification and redistribution. Closed SaaS products (Vapi, Retell, Bland) do not qualify: there is no code to rebrand, only an API to build a separate product on.

## The contract

| Path | Required | Purpose |
|---|---|---|
| `engine.json` | yes | `id`, `display_name`, `license`, `upstream.repo` and `pinned_tag`, `release` (raised to publish a change; image tags are `<upstream version>-rb.<release>`), `upstream.compose_file` (optional: upstream's own compose file, which the weekly job compares between releases), `requirements` (`vcpu`, `ram_gb`), and `install`: `services` (space-separated compose services to run), `health_service` (the one whose healthcheck means "ready"), `domain_restart` (services to restart when the domain changes), `login_path` (the sign-in page the smoke test checks for the brand) |
| `compose.yaml` | yes | The engine's services, using our images; web traffic only through Caddy |
| `Caddyfile` | yes | How Caddy routes the platform once setup is done (`{$RB_SITE}`, `{$RB_TLS}` are filled in) |
| `codemod/rules.json` | yes | What `core/codemod/rebrand.mjs --engine <id>` changes; keys are documented in [engines/dograh/codemod/README.md](../engines/dograh/codemod/README.md). `ui.source` is `"upstream"` (default: the UI comes from the upstream checkout and is rewritten) or `"engine"` (the UI is our own code in `engines/<id>/<ui.root>`, for an upstream with no dashboard, such as LiveKit) |
| `codemod/overlay/` | as needed | Files the rules copy in or replace |
| `hooks/prepare` | yes | Writes the engine's secrets and settings into `.env` and any config files; runs on install and again when the domain changes, so it must be safe to repeat |
| `hooks/apply-brand` | yes | Stores a brand record (`core/brand/schema.json`) and its images where the engine's UI reads them |
| `hooks/create-admin` | yes | Creates the first admin; prints `{"user_id"}` |
| `hooks/close-signup` | if the engine has public signup | Turns it off |
| `hooks/upgrade` | yes | Migrates between versions (`{"from", "to"}` on stdin) |
| `build/` | yes | Dockerfiles and `build.sh`, which builds the engine's images as `local/<name>:<tag>` and prints the tag as its last line. CI picks up every engine that has one |
| `test/upgrade_data.py` | yes | `seed` adds what an owner would have (an agent, a provider key, a member) to the published release; `check` confirms it survived the update to the new build and that no one can make an account from outside. CI runs it between the two installs |
| `README.md` | yes | Measured facts about the upstream: where the name, logos, theme and telemetry live |

Hooks read JSON on stdin, print JSON on stdout and exit non-zero on failure. Shell hooks can source `$RB_HOME/app/lib.sh` for `getenv`, `setenv`, `keep` and `rand`.

## Done means

- `npm run guard -- <id>` reports no unallowlisted original-name hits.
- Changing the brand needs no rebuild.
- No telemetry, tunnel or hosted service of the upstream vendor is reachable by default.
- The upstream license text ships in the images.
- `.github/workflows/build.yml` passes: a fresh install completes the setup wizard and shows the branded sign-in page, and updating from the published release keeps the owner's data, brand and closed sign-up.
