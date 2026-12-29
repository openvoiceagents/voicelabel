# dograh hooks

Executables the wizard and installer call. Each reads JSON on stdin, prints JSON on stdout and exits non-zero with a one-line reason on failure.

| Hook | Runs in | Input | Does |
|---|---|---|---|
| `prepare` | host | ignored | Writes Dograh's secrets (once) and settings to `.env`, and the TURN config with the NAT-aware external IP; restarts TURN when that config changes. Runs on install and on a domain change |
| `apply-brand` | wizard | `{brand, assets}` | Writes `brand.json` and logo files to the brand volume the UI and API read |
| `create-admin` | wizard | `{email, password}` | Signs up the first account through the API (signup is open only on the internal network during setup) and records it as the only brand admin |
| `close-signup` | host | `{}` | Sets `ENABLE_SIGNUP=false` and restarts the API |
| `upgrade` | host | `{from, to}` | Restarts on the new images; the API migrates its database on start |

Host hooks get `RB_HOME` (install directory) and, except `prepare`, `RB_COMPOSE` (the compose command); shell hooks source `$RB_HOME/app/lib.sh`. Wizard hooks get `RB_API_URL` and `RB_BRAND_DIR`.
