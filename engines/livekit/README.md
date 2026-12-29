# engine: livekit

Voice agents on [LiveKit](https://github.com/livekit/livekit) (Apache-2.0): its media server, SIP service and Agents framework. LiveKit has no open-source dashboard, so the UI here is our own console in `console/` (`"ui": {"source": "engine"}` in `codemod/rules.json`). The codemod copies it to `.work/livekit-rb/console` and adds the shared brand layer under `src/rb`; build and run it from there.

Install with `install.sh --engine livekit`. The server needs the same ports as Dograh (deploy/README.md). Phone calls also need SIP on 5060 (UDP and TCP) and call audio on UDP 10000-10100, opened only when you connect a carrier.

| Service | Image | Role |
|---|---|---|
| `console` | ours, `build/Dockerfile.console` | the branded UI and its API, SQLite on the `console-data` volume |
| `agent` | ours, `build/Dockerfile.agent` | the agent program |
| `livekit` | `livekit/livekit-server` | media server; browsers reach it at `/rtc` through Caddy; UDP 49152-49200, TCP 5349, TURN on UDP 3478 |
| `sip` | `livekit/sip` | phone calls |
| `redis` | `redis:7` | shared state for the media and phone servers |

| Folder | Contents |
|---|---|
| `engine.json` | Manifest: pinned LiveKit server release, requirements, services |
| `codemod/rules.json` | The console's brand-layer settings (session cookie, access check) and guard patterns |
| `console/` | Next.js console. Accounts live in SQLite (Node's built-in `node:sqlite`) at `$CONSOLE_DATA_DIR/console.db`; passwords use scrypt; sessions are httpOnly cookies whose token only the browser holds |
| `agent/` | The agent program (Python, LiveKit Agents). Registers with the LiveKit server as `voice-agent`; for each call it reads the agent's settings and the provider keys it needs from the console (`/api/worker/...`, with `AGENT_TOKEN`), answers with the chosen speech-to-text, language model and text-to-speech, and reports the call and its transcript. Every service is built from its plugin with the owner's own key, never LiveKit's hosted gateway, and the program refuses a `*.livekit.cloud` server. `services.py` holds the mapping and is tested by `npm test` |
| `build/` | `build.sh` builds `livekit-console`, `livekit-agent` and the setup wizard; their Dockerfiles |
| `compose.yaml`, `Caddyfile` | The services below, and the proxy routes: `/rtc` to the media server, the worker API closed, the rest to the console |
| `hooks/` | `prepare` (secrets, `livekit.yaml`, `sip.yaml`), `apply-brand`, `create-admin` (calls the console's one-time setup endpoint with `CONSOLE_SETUP_TOKEN`), `close-signup` (nothing to close: there is no sign-up), `upgrade` |
| `test/` | Unit tests for the console's data and the agent program's service mapping (`npm test`) |

Develop:

```bash
(cd engines/livekit/console && npm install)
npm run rebrand -- livekit
cd .work/livekit-rb/console && CONSOLE_DATA_DIR=/tmp/console RB_BRAND_DIR=/tmp/brand npx next dev
```

Run the agent program against a local LiveKit server in dev mode (key `devkey`, secret
`secret`) and a console started with the same `AGENT_TOKEN`:

```bash
python3 -m venv .work/agent-venv && .work/agent-venv/bin/pip install -r engines/livekit/agent/requirements.txt
docker run -d --name rb-livekit-dev -p 7880:7880 -p 7881:7881 -p 7882:7882/udp livekit/livekit-server:v1.14.1 --dev --bind 0.0.0.0 --node-ip 127.0.0.1
cd engines/livekit/agent && LIVEKIT_URL=ws://localhost:7880 LIVEKIT_API_KEY=devkey LIVEKIT_API_SECRET=secret \
  CONSOLE_URL=http://localhost:3000 AGENT_TOKEN=... ../../../.work/agent-venv/bin/python agent.py start
```

Then open an agent in the console and use Test call. The console needs the same
`LIVEKIT_*` values, `LIVEKIT_PUBLIC_URL=ws://localhost:7880` and `AGENT_TOKEN`.
