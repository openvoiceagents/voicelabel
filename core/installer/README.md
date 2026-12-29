# installer

Entry point: the top-level [`install.sh`](../../install.sh). It runs as root and needs no answers except "install Docker?".

## What it does

1. Checks the OS (Ubuntu or Debian), CPU and RAM against the engine's `engine.json`, and that ports 80 and 443 are free.
2. Installs Docker with get.docker.com if missing, after asking (`--yes` skips the question).
3. Picks the address: `--domain`, otherwise `<public-ip>.sslip.io` with HTTPS from Caddy, and writes the core settings into `<dir>/.env` (mode 600).
4. Runs the engine's `prepare` hook, which adds the engine's secrets (generated once, kept on re-runs) and config files, such as Dograh's TURN config with the NAT-aware external IP.
5. Copies the engine's compose file, `Caddyfile`, `engine.json` and hooks into place.
6. Starts Caddy and the setup wizard, prints the private setup link, and exits.
7. Leaves [`finish.sh`](finish.sh) running in the background. It pulls and starts the engine's `install.services`, waits for `install.health_service`, reports progress to the wizard, waits for the wizard to finish, moves to the owner's domain when its DNS points here, closes public signup, then switches Caddy from the wizard to the platform and removes the wizard.

Re-running on an installed server is the upgrade: pull, run the engine's `upgrade` hook, reload Caddy. Data and branding are kept.

## Layout on the server (default `/opt/voice-platform`)

| Path | What |
|---|---|
| `.env` | Secrets and settings, root only. Compose reads it; `COMPOSE_FILE` points at both compose files, and `COMPOSE_PROJECT_NAME` is the install folder's name, so installs in different folders never share containers or data |
| `core.compose.yaml` | Caddy and the wizard (this folder's `compose.yaml`) |
| `engine.compose.yaml` | The engine's services (`engines/<id>/compose.yaml`) |
| `caddy/Caddyfile` | The setup config during setup, the platform config afterwards |
| `app/` | `finish.sh`, `lib.sh`, `engine.json`, both Caddyfiles, the engine's hooks |
| `state/` | `progress.json`, `setup.json`, `finished.json`, `install.log`, `setup-url` (deleted when setup ends) |

Day-to-day: `cd /opt/voice-platform && docker compose ps` (or `logs`, `restart`).

## Options

`--engine`, `--dir`, `--domain`, `--ip`, `--setup-token`, `--registry`, `--no-pull`, `--images-from <tar>`, `--tls internal|off` (testing only), `--yes`, `--force`. See the header of `install.sh`. The cloud templates in [`deploy/`](../../deploy/) pass `--yes --setup-token --ip`.

## Smoke test

[`smoke.sh`](smoke.sh) completes the wizard on a fresh install over HTTP, waits for the platform, and checks the sign-in page shows the test brand and not the upstream name (`--forbid <name>`). CI runs it after every build.

## Testing locally

```bash
engines/dograh/build/build.sh            # builds local/{dograh-api,dograh-ui,setup-wizard}
```

Then run `install.sh` with `RB_SOURCE=<checkout>` and `--registry local --no-pull --tls off --domain localhost` inside a throwaway Ubuntu container that can reach the host's Docker.

## Not done yet

- The repo `github.com/openvoiceagents/voicelabel` and its images at `ghcr.io/openvoiceagents/voicelabel` do not exist until it is published; until then the one-line install and the cloud setups cannot download anything.
- Not yet run on a real VPS or cloud (Let's Encrypt, get.docker.com, TURN behind cloud NAT, the deploy templates).
