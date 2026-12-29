# Voicelabel: white-label open-source voice AI platforms

**Rebrand open-source voice AI platforms as your own product, on your own server, with one command.**

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![CI](https://github.com/openvoiceagents/voicelabel/actions/workflows/build.yml/badge.svg)](https://github.com/openvoiceagents/voicelabel/actions/workflows/build.yml)
![Self-hosted](https://img.shields.io/badge/self--hosted-yes-teal)

![Voicelabel: make open-source voice AI your own product](.github/social-preview.png)

## The problem

Great open-source voice AI platforms exist. But turning one into **your own product** takes weeks of engineering:

- forking it and replacing the vendor's name, logo and colors on every screen, email and widget;
- removing its telemetry and hosted services;
- closing public sign-up and adding team management;
- setting up servers, HTTPS, domains and call audio;
- and doing it all again every time upstream releases.

## The fix

Voicelabel does that work for you, and keeps doing it on every upstream release. Run one command, fill in one setup page, and you get **a voice agent platform with your name, logo, colors and domain**, ready for your team or your clients. No fork to maintain, no code to write. It is free and open source, and it sells and hosts nothing.

## Why use it

- **Your brand everywhere:** name, logo, colors, favicon, emails and the web widget.
- **One command, no code:** a setup page asks for your brand and admin account. No YAML, no rebuilds.
- **Always up to date:** every week we check each supported platform for new releases and rebrand them. You upgrade by running the install line again.
- **Your server, your data:** calls, recordings and keys stay on your machine. No calls home to any vendor.
- **Three looks:** Glass, Material and Swiss, each with light and dark mode. Change them any time in Settings.
- **Private by default:** no public sign-up. You add your team in Settings > Team.

## How it works

1. **Run one line** on an Ubuntu server, or in AWS, Azure or Google Cloud's browser terminal.
2. **Open the private setup link** it prints and enter your name, logo, colors and admin account.
3. **Use your platform** at your own address: build voice agents, test calls, add your team.

## Install

Pick where it should run and open that option. Every option ends with a private setup link where you enter your name, logo, colors and admin account. Dograh is installed unless you choose LiveKit.

<details>
<summary><b>Guided setup</b> with <code>pip install voicelabel</code>: menus, for AWS, Azure or Google Cloud</summary>

<br>

Open your cloud's browser terminal ([AWS CloudShell](https://console.aws.amazon.com/cloudshell/home), [Azure Cloud Shell](https://shell.azure.com), [Google Cloud Shell](https://shell.cloud.google.com/?show=terminal)) and run:

```bash
pip install voicelabel && voicelabel
```

It asks where, which platform and how big, checks your sign-in and picks a free name before creating anything, shows what it will create, then prints your setup link. Later:

```bash
voicelabel status    # the setup link again, and whether the platform answers
voicelabel delete    # remove the server and everything created with it
```

[voicelabel on PyPI](https://pypi.org/project/voicelabel/)

</details>

<details>
<summary><b>Your own Ubuntu server</b>: any VPS or on-premises machine</summary>

<br>

On Ubuntu 22.04 or 24.04 with at least 4 vCPU, 8 GB RAM and a public IPv4:

```bash
curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/install.sh | sudo sh
```

For LiveKit:

```bash
curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/install.sh | sudo sh -s -- --engine livekit
```

The setup link appears in about a minute. Choosing a provider: [docs/hosting.md](docs/hosting.md).

</details>

<details>
<summary><b>AWS</b>: one line in CloudShell, no S3 bucket</summary>

<br>

Open [CloudShell](https://console.aws.amazon.com/cloudshell/home) (the <code>&gt;_</code> icon in the AWS console's top bar) and run:

```bash
curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/deploy/aws/deploy.sh | sh
```

It creates the server, a fixed IP and the firewall rules, and prints the setup link in about 7 minutes. Options go after `sh -s --`, for example `--region ap-south-1 --engine livekit`.

</details>

<details>
<summary><b>Azure</b>: one line in Cloud Shell, or the Deploy button</summary>

<br>

Open [Azure Cloud Shell](https://shell.azure.com) in Bash and run:

```bash
curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/deploy/azure/deploy.sh | sh
```

Or use the **Deploy to Azure** button in [deploy/](deploy/README.md). Options: `--location`, `--size`, `--engine livekit`.

</details>

<details>
<summary><b>Google Cloud</b>: one line in Cloud Shell</summary>

<br>

[Open in Cloud Shell](https://shell.cloud.google.com/cloudshell/editor?cloudshell_git_repo=https%3A%2F%2Fgithub.com%2Fopenvoiceagents%2Fvoicelabel&cloudshell_tutorial=deploy%2Fgcp%2Ftutorial.md&show=terminal) for a guided walkthrough, or run in any Cloud Shell:

```bash
curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/deploy/gcp/deploy.sh | sh
```

Options: `--zone`, `--project`, `--machine`, `--engine livekit`.

</details>

All commands and options: [deploy/](deploy/). Upgrading: run the same line again; data and branding stay.

## Supported platforms

| Engine | What you get | Status |
|---|---|---|
| [Dograh](engines/dograh/) | Visual voice agent builder, calls, recordings, web widget | Working |
| [LiveKit](engines/livekit/) | Our own console plus an agent program on LiveKit's media server, with phone (SIP) support | Working; first cloud and phone carrier tests in progress |
| More | Any open-source voice AI platform can plug in | [Add one](docs/adding-an-engine.md), or [ask for one](https://github.com/openvoiceagents/voicelabel/issues) |

## FAQ

**How do I remove Dograh branding?** Run the install line above and fill in the setup page. Dograh's name, logos, telemetry and hosted service calls are already gone from the images; your name, logo and colors go in their place. [More](docs/faq.md#how-do-i-remove-dograh-branding-and-white-label-dograh)

**How do I white-label LiveKit?** Add `-s -- --engine livekit` to the install line. You get a branded console on LiveKit's media server, SIP and Agents, with your own provider keys and no LiveKit Cloud. [More](docs/faq.md#how-do-i-white-label-livekit)

**How do I deploy my voice AI platform on AWS?** Open CloudShell in the AWS console, run the AWS line from Install above (or `pip install voicelabel && voicelabel`), and open the link it prints about 7 minutes later. No S3 bucket needed. [More](docs/faq.md#how-do-i-deploy-my-voice-ai-platform-on-aws)

**Is it a hosted service?** No. Everything runs on a server you control. Voicelabel hosts nothing and takes no cut.

**How does it compare to Vapi, Retell AI or Bland AI?** Those are hosted and usually charge per minute. This is open source and self-hosted: you own the server, data and brand, and pay your AI providers directly.

**Can my agents take real phone calls?** Yes: Twilio, Telnyx, Plivo, Exotel, Cloudonix or your own PBX with Dograh; any SIP trunk with LiveKit.

**Can I resell it?** Yes. Apache-2.0, and the platforms' licenses allow commercial use; keep the license notices that ship in the images.

**How do I get upstream updates?** Every week a check applies the rebrand to each platform's new release. Run the install line again to upgrade; data and branding stay.

**More questions:** costs, data residency, custom domains, security, team members and troubleshooting are answered in the [full FAQ](docs/faq.md).

## Change the look

Pick Glass (Apple-style), Material (Material 3) or Swiss (International Typographic Style) in the setup page or later in Settings > Branding. Owners can also change corners, spacing, font and colors for light and dark mode, reorder or hide pages, and add custom CSS. To add a look of your own, copy a folder in [core/runtime/next/looks/](core/runtime/next/looks/).

## For contributors

| Path | What |
|---|---|
| `install.sh` | The one-line installer |
| `core/` | Parts every engine shares: codemod, brand layer and looks, guard, setup wizard, installer |
| `engines/<id>/` | Everything specific to one platform |
| `deploy/` | Cloud setups (AWS, Azure, Google Cloud) |
| `docs/` | Hosting and adding an engine |

`npm test` runs the unit tests and security checks. `npm run test:ui` runs the browser tests against a test install. How to contribute, from fork to pull request: [CONTRIBUTING.md](CONTRIBUTING.md). Working with an AI coding agent: read [AGENTS.md](AGENTS.md) first.

## License

Apache-2.0 ([LICENSE](LICENSE), [NOTICE](NOTICE)). The license does not cover the Voicelabel name or logo. Third-party code and icons keep their own licenses: see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md); every image ships them under `/licenses`. Voicelabel is not affiliated with or endorsed by the projects it supports.
