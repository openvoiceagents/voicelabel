# Contributing to Voicelabel

Thanks for helping. Voicelabel makes open-source voice AI platforms usable as your own
product, and every fix, look, rule or engine makes that easier for everyone.

## Ways to help

- **Report a bug:** open an [issue](https://github.com/openvoiceagents/voicelabel/issues) with what you ran, what you expected and what happened. Add `/opt/voice-platform/state/install.log` if the install failed, with any keys or links removed.
- **Suggest a feature:** open an issue first, so we can agree on the approach before you build it.
- **Fix or build something:** pick an issue, say you are on it, then follow the flow below.
- **Add an engine:** follow [docs/adding-an-engine.md](docs/adding-an-engine.md).

**Security problems:** do not open a public issue. Use **Security > Report a vulnerability** on this repository, and we will reply privately.

## Before you start

Read [AGENTS.md](AGENTS.md), sections 1 and 2. Its guardrails apply to every change, by people and AI coding agents alike. The short version:

- No vendor telemetry, hosted services or "phone home" calls may work by default.
- Public sign-up stays off. People join through the admin.
- Never commit secrets, `.env` files, `.work/` or generated files.
- Every codemod rule and allowlist entry says **why**.
- `core/` never names an engine.
- No new dependencies when the standard library or an existing module will do.

## Set up

You need Node.js 22.18 or newer, Python 3.10 or newer and git. For image builds and test installs you also need Docker.

```bash
git clone https://github.com/<your-account>/voicelabel.git
cd voicelabel
npm install
git clone --depth 1 --branch dograh-v1.55.0 https://github.com/dograh-hq/dograh.git .work/dograh
```

## The flow

1. **Fork** the repository and **branch** from `main`: `git checkout -b fix/short-name`.
2. **Make one focused change.** Keep it small. Delete what your change makes unused.
3. **Add or update tests** next to the code you changed.
4. **Run the checks** that apply (table below) and fix what they report.
5. **Commit** with a message that says why, not only what:
   `Sidebar: read the platform after hydration`.
6. **Open a pull request** against `main`. Say what changed, why, and which checks you ran. Screenshots help for anything people see.
7. **Review:** CI runs the same checks, and a maintainer reviews. Every pull request needs one approval and all review threads resolved before it merges. Nobody pushes to `main` directly.

## Checks

| You changed | Run | Must show |
|---|---|---|
| anything | `npm test` | every suite passes, security scan `0 failing` |
| codemod, rules, overlays, runtime, looks | `npm run rebrand -- dograh` | `"problems": []` |
| the same | `npm run guard -- dograh` | `0 failing` |
| the same | `(cd .work/dograh-rb/ui && npx tsc --noEmit -p .)` | no errors |
| images, Dockerfiles, hooks, installer | `engines/<id>/build/build.sh`, then a test install | healthy platform, sign-in shows the brand |
| UI people see | `npm run test:ui` against a test install | every browser test passes |

Run test installs in their own folder with a unique name (`--dir /tmp/rb-test-mine`), never on a platform someone uses. Details: [AGENTS.md, section 5](AGENTS.md#5-working-on-the-code) and [section 7](AGENTS.md#7-tests).

## Style

- **Shell:** POSIX `sh` with `set -eu`, every variable quoted.
- **Python:** standard library only, with type hints.
- **TypeScript:** ES modules and plain functions, small React components.
- **CSS:** colors from tokens, corners from `--radius`.
- **Comments** say why. Every file starts with a short comment on what it is for.
- **Text people read:** short sentences, no jargon, and errors that say what to do next. Call AI phone assistants "agents", never "bots".

## License

Voicelabel is Apache-2.0. By opening a pull request you agree that your contribution is
licensed under the same terms ([LICENSE](LICENSE)). Keep upstream license notices
intact; new third-party code goes in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
