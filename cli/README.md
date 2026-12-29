# voicelabel

**Make open-source voice AI your own product.** A guided setup that puts a voice AI
platform on your own server, under your own name, logo, colors and domain.

```bash
pip install voicelabel && python3 -m voicelabel
```

`python3 -m voicelabel` works in every cloud terminal, where pip puts the `voicelabel`
command in a folder that is often not on your PATH. Where it is, or with
`pipx run voicelabel`, the short name works too.

Run it in your cloud's browser terminal (AWS CloudShell, Azure Cloud Shell or Google
Cloud Shell), where you are already signed in. It asks three things (where, which
platform, how big), shows what it will create, then builds the server, waits until the
platform answers and prints your private setup link.

```
python3 -m voicelabel                 guided setup
python3 -m voicelabel status [name]   the setup link again, and whether the platform answers
python3 -m voicelabel list            servers made from this terminal
python3 -m voicelabel delete [name]   remove a server and everything created with it
```

Every step can be skipped with an option, for scripts:
`python3 -m voicelabel deploy aws --engine livekit --size standard --where eu-west-1 --yes`.

- **Clouds:** AWS, Azure, Google Cloud, or any Ubuntu 22.04/24.04 server.
- **Platforms:** Dograh and LiveKit today; more plug in.
- **Needs:** Python 3.9 or newer, and the cloud's own command-line tool (already in
  every cloud browser terminal). Nothing else is installed.
- **Your data:** the setup link is saved in `~/.config/voicelabel/`, readable only by you.

Source, docs and issues: https://github.com/openvoiceagents/voicelabel. Apache-2.0.
