# Voicelabel FAQ: white-label and self-host open-source voice AI

Plain answers about rebranding open-source voice AI platforms such as Dograh and LiveKit
and running them as your own product, on your own server. Each answer stands on its own.

**Contents:** [Basics](#basics) · [Rebranding Dograh and LiveKit](#rebranding-dograh-and-livekit) ·
[Deploying](#deploying-on-aws-azure-google-cloud-or-any-server) · [Phone calls and AI providers](#phone-calls-and-ai-providers) ·
[Running it as a business](#running-it-as-a-business) · [Privacy and security](#privacy-and-security) ·
[Costs](#costs) · [Updates and support](#updates-and-support) · [Troubleshooting](#troubleshooting)

---

## Basics

### What is Voicelabel?

Voicelabel is a free, open-source (Apache-2.0) tool that turns an open-source voice AI
platform into your own branded product. You run one command on your own server, fill in a
setup page, and get the platform under your name, logo, colors and domain. It supports
Dograh and LiveKit today, and more platforms can be added.

### What problem does it solve?

Platforms like Dograh and LiveKit are open source, but turning one into a product you can
put your name on takes weeks: finding every place the vendor's name and logo appear,
switching off its telemetry and hosted services, setting up a server, HTTPS, call audio
ports and updates. Voicelabel does all of that for you, and keeps doing it as the
platforms release new versions.

### Who is it for?

- **Agencies and resellers** that want to sell voice AI agents under their own brand.
- **Companies** that want an in-house voice AI platform their teams see as their own.
- **Developers** who want a self-hosted voice agent platform without rebuilding a UI.

You do not need to be a developer to install it.

### Is Voicelabel a hosted service or a SaaS?

No. Voicelabel hosts nothing and sells nothing. Everything runs on a server you control,
and the branded platform never calls the original vendor's hosted services.

### Is it free?

Yes. Voicelabel is free and open source under Apache-2.0. You pay only for your server and
for the AI providers (speech, language model, voice) and phone carrier you choose.

### What is a white-label voice AI platform?

A voice AI platform where you build and run AI phone and web agents, shown under your own
brand instead of the maker's. Your customers or teams see your name, logo and domain
everywhere: sign-in page, dashboard, browser tab and the embed widget.

### How is it different from hosted voice AI platforms like Vapi, Retell AI or Bland AI?

Hosted platforms run everything for you and usually charge per minute on top of the AI
costs. Voicelabel gives you an open-source platform that you run yourself: you own the
server, the data and the brand, and you pay your providers directly. It suits you if you
want control, your own brand, or your data in a specific country. It does not suit you if
you want someone else to run the servers.

---

## Rebranding Dograh and LiveKit

### How do I remove Dograh branding and white-label Dograh?

Install Voicelabel with the Dograh platform (the default):

```bash
curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/install.sh | sudo sh
```

Then open the setup link it prints and enter your name, logo and colors. The images it
installs already have Dograh's name, logos, favicon, page titles and embed widget name
replaced with yours, its telemetry (PostHog, Sentry) switched off, and its hosted service
calls removed. Nothing needs to be edited by hand.

### How do I white-label LiveKit?

LiveKit has no open-source dashboard, so Voicelabel ships its own branded console on top of
LiveKit's media server, SIP service and Agents framework. Install it with:

```bash
curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/install.sh | sudo sh -s -- --engine livekit
```

You get a console under your brand where you create agents, pick speech, language and voice
providers, connect a phone carrier and see calls and transcripts. It uses your own provider
keys and never LiveKit Cloud.

### What exactly gets rebranded?

The platform's name in every screen and message, logos and favicon, colors, page titles,
link previews, the embed widget, the sign-in page and the browser tab. You can also choose
a look (Glass, Material or Swiss), light or dark mode, corners, spacing, fonts, custom CSS,
and which pages appear in the menu and what they are called.

### How do I know no trace of the original brand is left?

Every build is checked by a guard that scans the whole output for the original name and
fails the build if any visible mention is left without a recorded reason. Internal code
names that users never see are listed with the reason they are safe.

### Can I change the branding after installing?

Yes, any time, in Settings > Branding (name, logo, colors, look, theme, custom CSS),
Settings > Pages (order, rename or hide pages) and Settings > Design. Changes show at once,
with no rebuild or restart.

### Can I use my own domain?

Yes. Point your domain's A record at the server's IP address, then enter the domain on the
setup page, or re-run the installer with `--domain voice.example.com`. HTTPS certificates
are issued and renewed automatically. Until then, the platform works on a free address based
on the server's IP.

### Is it legal to rebrand Dograh or LiveKit?

Dograh is under the BSD-2-Clause license and LiveKit under Apache-2.0. Both allow you to
change and redistribute the software, including under another name, as long as you keep
their license notices. Voicelabel keeps those notices inside every image, in `/licenses/`.
Neither license grants use of the original trademarks, which is one more reason the
original names are removed. This is not legal advice; check with your own lawyer for your
situation.

### Do I need to fork Dograh or LiveKit to white-label them?

No. Voicelabel applies its changes to each upstream release automatically (a "codemod"),
so you never maintain a fork, and upstream fixes reach you without merging by hand.

---

## Deploying on AWS, Azure, Google Cloud or any server

### How do I deploy my voice AI platform on AWS?

1. Sign in to the AWS console and open **CloudShell** (the `>_` icon in the top bar).
2. Paste this line and press Enter:

   ```bash
   curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/deploy/aws/deploy.sh | sh
   ```

3. Wait about 7 minutes. It creates the server, a fixed IP and the firewall rules, installs
   the platform and prints your private setup link.
4. Open the link and enter your brand and admin account.

To choose the region or platform, add options: `| sh -s -- --region ap-south-1 --engine livekit`.
No S3 bucket or template upload is needed.

Prefer menus? In CloudShell run `pip install voicelabel && python3 -m voicelabel` instead. It walks you
through region, platform and size, checks everything before creating anything, and
`python3 -m voicelabel delete` removes it all later.

### How do I deploy it on Azure?

Open [Azure Cloud Shell](https://shell.azure.com) in Bash mode and run:

```bash
curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/deploy/azure/deploy.sh | sh
```

There is also a **Deploy to Azure** button in [deploy/README.md](../deploy/README.md).

### How do I deploy it on Google Cloud (GCP)?

Open [Google Cloud Shell](https://shell.cloud.google.com/?show=terminal) and run:

```bash
curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/deploy/gcp/deploy.sh | sh
```

### Can I install it on my own server, VPS or on-premises?

Yes. Any Ubuntu 22.04 or 24.04 server with a public IPv4 works: Hetzner, DigitalOcean,
Vultr, Linode, an Indian cloud such as E2E Networks, or your own data center. Run on the
server:

```bash
curl -fsSL https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/install.sh | sudo sh
```

See [hosting.md](hosting.md) for choosing a provider.

### What server size do I need?

At least 4 vCPU and 8 GB RAM. On AWS the default is a t3.xlarge (4 vCPU, 16 GB). Choose a
bigger server if you expect many calls at the same time.

### Which ports must be open?

TCP 80, 443, 3478 and 5349, and UDP 443, 3478, 5349 and 49152-49200 for browser call audio.
LiveKit phone calls also need SIP on 5060 (TCP and UDP) and UDP 10000-10100. The cloud
setup lines open these for you.

### Can I run it on my laptop?

For trying the screens and browser test calls, yes. For real phone calls, no: a laptop
behind a home router cannot receive call audio. Use a server with a public IP.

### Can I run it in a specific country for data residency?

Yes. Pick a region in that country (for example AWS Mumbai `ap-south-1` for India, or an
EU region for Europe). Calls, recordings and data stay on that server. Your AI providers
may process audio elsewhere, so choose them with the same care.

### How do I upgrade?

Run the same install line again. It upgrades in place and keeps every agent, call,
recording and your branding. Before a release ships, CI installs the previous one, adds
agents, keys and team members, updates it and checks nothing was lost.

### Should I back up before upgrading?

For a platform with real clients, yes. Copy the database first:
`cd /opt/voice-platform && sudo docker compose exec postgres pg_dumpall -U postgres > backup.sql`
(Dograh). Keep the file somewhere other than the server.

### How do I delete everything I created in the cloud?

Each cloud setup line prints its own delete command at the end, for example
`aws cloudformation delete-stack --stack-name voice-platform`. That removes the server,
its IP and firewall rules, and all data on it.

---

## Phone calls and AI providers

### Can my agents make and receive real phone calls?

Yes. With Dograh, connect Twilio, Telnyx, Plivo, Exotel, Cloudonix, or your own Asterisk or
PBX. With LiveKit, connect any SIP trunk from your carrier. Browser calls and an embeddable
web widget work without a carrier.

### Which AI models and voices can I use?

You bring your own keys. Dograh works with OpenAI, Azure, Google, Groq, OpenRouter,
Deepgram, ElevenLabs, Cartesia, Sarvam and Speechmatics, among others. The LiveKit console offers OpenAI, Deepgram and Cartesia, plus any
OpenAI-compatible model server you run yourself.

### Can I use my own or a self-hosted LLM?

Yes. Both platforms accept an OpenAI-compatible endpoint, so you can point agents at a model
you host or a private deployment.

### Do I need LiveKit Cloud or a Dograh account?

No. Nothing calls LiveKit Cloud or Dograh's hosted services. The LiveKit agent program even
refuses to connect to a `*.livekit.cloud` server.

---

## Running it as a business

### Can I resell it to my clients?

Yes. Voicelabel is Apache-2.0 and the platforms' licenses allow commercial use and
redistribution. Keep the license notices that ship in the images.

### How do I add team members?

Public sign-up is off on purpose. The admin adds people in Settings > Team > Add member, with
an email, a role and a starting password to pass on privately.

### Why is public sign-up turned off?

The platform is one owner's private workspace, often on a public address. With sign-up on,
anyone who found the address could create an account, and each would get a separate, empty
workspace instead of joining yours.

### Can I run one platform per client?

Yes. Install one server per client, each with its own brand and domain. Each platform is
separate, with its own data.

### Will search engines index my platform?

No. The platform serves a `robots.txt` that asks search engines not to index it, since it is
a private workspace.

---

## Privacy and security

### Does it send any data to Dograh, LiveKit or Voicelabel?

No. Upstream telemetry, analytics and "phone home" calls are removed or switched off, and
Voicelabel collects nothing. Your data goes only to the AI providers and carrier you choose.

### Where are my secrets kept?

In `/opt/voice-platform/.env` on your server, readable only by root. They are never printed,
logged or put in a URL.

### Why is the setup link secret?

Anyone who opens it can create the admin account. It stops working once the admin exists.
Do not share it.

---

## Costs

### How much does it cost to run?

Voicelabel is free. You pay your cloud for the server (a 4 vCPU server is usually tens of
dollars a month) plus per-use costs of your speech, language model and voice providers and
your phone carrier. There is no per-minute platform fee.

### Is it cheaper than a hosted voice AI platform?

Usually, at steady volume, because there is no platform margin per minute. You take on
running the server yourself.

---

## Updates and support

### Do I get upstream updates and new features?

Yes. Every week Voicelabel checks each supported platform for a new release, applies the
rebrand, compares its setup file and tests updating an existing platform. If anything
breaks, it opens an issue instead, and nothing ships until it is fixed. Otherwise the
update is merged, new images are built, and you run the install line
again to upgrade.

### Can I add another open-source voice AI platform?

Yes. Platforms plug in through a small contract: a manifest, rewrite rules and a few setup
scripts. See [adding-an-engine.md](adding-an-engine.md).

### Where do I get help or report a bug?

Open an issue on [GitHub](https://github.com/openvoiceagents/voicelabel/issues). Report
security problems privately under Security > Report a vulnerability. See
[CONTRIBUTING.md](../CONTRIBUTING.md) to contribute.

---

## Troubleshooting

### The setup link does not open.

The platform may still be starting; wait a few minutes and try again. Check that ports 80
and 443 are open. The install log is `/opt/voice-platform/state/install.log`.

### Phone or browser calls connect but there is no audio.

The UDP ports are usually closed. Open UDP 3478, 5349 and 49152-49200 (and 10000-10100 for
LiveKit phone calls) in your cloud firewall.

### How do I see what is running?

On the server: `cd /opt/voice-platform && docker compose ps`, and `docker compose logs <service>`
for one service's log. Never run `docker compose down -v`: it deletes every agent, call and
recording.
