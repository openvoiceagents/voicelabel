# Voicelabel

![Voicelabel: your own branded voice AI platform, on your own server](.github/social-preview.png)

Turn an open-source voice AI platform into your own branded platform, on your own server, in minutes.

Run one line, fill in a short setup wizard (name, logo, color, tagline, look, admin account, domain), and you get a voice AI platform with your brand on every screen, email and embed widget. No YAML, no code, no rebuilds; branding can be changed later from the platform's settings. Free and open source; it sells and hosts nothing.

> Status: works end to end on a local test machine and in CI. Not yet public or run on a real server.

## Install

On any Ubuntu server with 4 vCPU and 8 GB RAM:

```bash
curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/install.sh | sudo sh
```

It prints a private setup link within a minute. On AWS, Azure or Google Cloud, paste one line into the cloud's own browser terminal instead: [deploy/](deploy/). Choosing a server: [docs/hosting.md](docs/hosting.md).

## Looks

Three design languages, chosen in the wizard or later under Settings → Branding: **Glass** (Apple-style), **Material** (Material 3) and **Swiss** (International Typographic Style). Each has its own navigation, icon set and components.

On top of the look, owners can change corners, spacing, font and colors for light and dark mode under Settings → Branding → Advanced theme, with a live preview, export and import, and custom CSS as a last resort. No rebuild. Settings → Pages orders, renames and hides pages in the navigation, also with a live preview. Settings → Design shows every part in the current theme. To add a look of your own, copy a folder in [core/runtime/next/looks/](core/runtime/next/looks/).

## Engines

| Engine | Status |
|---|---|
| [Dograh](engines/dograh/) | Working locally |
| [LiveKit](engines/livekit/) | Working locally (`install.sh --engine livekit`): our own console and an agent program that answers calls. Not yet tested on a cloud server or with a phone carrier |

New engines plug in through [docs/adding-an-engine.md](docs/adding-an-engine.md).

## Repository

| Path | What |
|---|---|
| `install.sh` | The one-line installer |
| `core/` | Engine-independent parts: codemod runner, runtime brand layer and looks, guard, wizard, installer pieces |
| `engines/<id>/` | Everything specific to one upstream platform |
| `deploy/` | Cloud setups (AWS, Azure, Google Cloud) |
| `docs/` | Spec, hosting, adding an engine |

`npm test` runs the unit tests (codemod, runtime, wizard, installer); `npm run test:ui` runs the browser tests against a test install (see [AGENTS.md](AGENTS.md#7-tests)). Working on the repo with an AI coding agent: see [AGENTS.md](AGENTS.md).

## License

Apache-2.0 ([LICENSE](LICENSE), [NOTICE](NOTICE)). The license does not cover the Voicelabel name or logo. Third-party code and icons keep their own licenses: see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md); every image ships them under `/licenses`. This project is not affiliated with or endorsed by the upstream projects it supports.
