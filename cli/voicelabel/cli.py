"""voicelabel: a guided terminal setup that puts a branded voice AI platform on a cloud or
a server, then gets out of the way.

  voicelabel                 guided setup (the default)
  voicelabel status [name]   show the setup link and whether the platform answers
  voicelabel list            servers this tool created from this terminal
  voicelabel delete [name]   remove a server and everything created with it

It runs the scripts in deploy/ (bundled in this package) with the cloud's own CLI, which
the cloud's browser terminal already has signed in. Standard library only, Python 3.9+
(AWS CloudShell ships 3.9). Every way out of the journey ends with a plain message and
the next step; nothing half-made is left without saying how to finish or delete it.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import signal
import ssl
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from importlib import resources
from pathlib import Path
from typing import Dict, List, Optional, Sequence

from . import __version__, clouds, ui

INSTALL_URL = "https://raw.githubusercontent.com/openvoiceagents/voicelabel/main/install.sh"

ENGINES = [
    ("dograh", "Dograh", "build agents visually; web calls and an embed widget"),
    ("livekit", "LiveKit", "phone calls over SIP, with our own console"),
]
SIZES = [
    ("standard", "Standard", "4 vCPU, 16 GB: right for most platforms"),
    ("large", "Large", "8 vCPU, 32 GB: many calls at once"),
]


class Stop(Exception):
    """Ends the journey with a boxed message: (title, what to do next)."""

    def __init__(self, title: str, hint: str = "", details: Sequence[str] = ()) -> None:
        super().__init__(title)
        self.title, self.hint, self.details = title, hint, list(details)


# ---- saved deploys: so the link and the delete command are never lost ------------------


def state_dir() -> Path:
    base = Path(os.environ.get("XDG_CONFIG_HOME") or Path.home() / ".config")
    d = base / "voicelabel"
    d.mkdir(parents=True, exist_ok=True)
    d.chmod(0o700)
    return d


def save(name: str, data: Dict) -> None:
    """Saved readable by this user only: the setup link is a secret until the admin exists."""
    path = state_dir() / f"{name}.json"
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        json.dump(data, f, indent=2)


def load(name: str) -> Optional[Dict]:
    path = state_dir() / f"{name}.json"
    return json.loads(path.read_text()) if path.exists() else None


def saved() -> List[Dict]:
    return [json.loads(p.read_text()) for p in sorted(state_dir().glob("*.json"))]


def forget(name: str) -> None:
    for ext in ("json", "log"):
        (state_dir() / f"{name}.{ext}").unlink(missing_ok=True)


# ---- the platform answering -------------------------------------------------------------


def is_up(link: str) -> bool:
    """The setup page or platform answers over HTTPS with a valid certificate."""
    try:
        urllib.request.urlopen(link.split("?")[0], timeout=8, context=ssl.create_default_context())  # noqa: S310 - our own server
        return True
    except urllib.error.HTTPError as e:
        return e.code in (401, 403, 404)
    except (urllib.error.URLError, OSError, ValueError):
        return False


# ---- guided deploy ----------------------------------------------------------------------


def choose_target(preset: Optional[str]) -> str:
    if preset:
        return preset
    here = clouds.detect(clouds.environ())
    opts = []
    for key, c in clouds.CLOUDS.items():
        opts.append((key, c["label"], f"you are in {c['shell']}" if key == here else ""))
    opts.append(("server", "This Ubuntu server", "install right here"))
    return ui.menu("Where should your platform run?", opts, here or "aws")


def choose_place(cloud: str, preset: Optional[str]) -> str:
    if preset:
        return preset
    c = clouds.CLOUDS[cloud]
    now = clouds.current_place(cloud, clouds.environ())
    opts = [(k, label, k) for k, label in c["places"]]
    if now and now not in dict(c["places"]):
        opts.insert(0, (now, now, "your current one"))
    opts.append(("other", "Another one", "type its code"))
    pick = ui.menu(f"\n{c['where_label']}: where should the server be?", opts, now or opts[0][0])
    if pick == "other":
        pick = ui.text(f"  {c['where_label']} code", check=lambda v: "" if v and " " not in v else "Type a code such as " + opts[0][0])
    return pick


def choose_project(preset: Optional[str]) -> str:
    project = preset or clouds.gcp_project()
    if project:
        return project
    projects = clouds.gcp_projects()
    if not projects:
        raise Stop("No Google Cloud project to put the server in.", f"Create one at console.cloud.google.com/projectcreate (with billing turned on), then run {clouds.CMD} again.")
    return ui.menu("\nWhich Google Cloud project?", [(p, p, "") for p in projects], projects[0])


def check_cloud(cloud: str, steps: ui.Steps) -> str:
    c = clouds.CLOUDS[cloud]
    if not shutil.which(c["tool"]):
        raise Stop(f"The {c['label']} command-line tool is not here.", c["install"])
    steps.start(f"Checking your {c['label']} sign-in")
    ok, who = clouds.signed_in(cloud)
    if not ok:
        steps.done(False)
        raise Stop(f"You are not signed in to {c['label']}.", c["signin"], [who])
    steps.done(label=f"Signed in to {c['label']} ({who})")
    return who


def summary(rows: Sequence[Sequence[str]], cloud: str, name: str) -> None:
    w = max(len(k) for k, _ in rows)
    ui.write()
    ui.box([f"{ui.dim(k.ljust(w))}  {v}" for k, v in rows] + ["", (f"{clouds.CLOUDS[cloud]['label']} bills this server while it runs. Delete it any time: {clouds.CMD} delete {name}", ui.dim)], title="Ready to create")


def deploy(a: argparse.Namespace) -> int:
    ui.header(__version__)
    target = choose_target(a.target)
    if not a.target:
        ui.write()
    engine = a.engine or ui.menu("Which platform?", ENGINES, "dograh")
    if target == "server":
        return install_here(engine)

    c = clouds.CLOUDS[target]
    if not a.engine:
        ui.write()
    steps = ui.Steps()
    try:
        who = check_cloud(target, steps)
    finally:
        steps.close()
    project = choose_project(a.project) if target == "gcp" else None
    where = choose_place(target, a.where)
    size = a.size or ui.menu("\nHow big a server?", SIZES, "standard")

    steps = ui.Steps()
    steps.start("Picking a free name")
    name = clouds.free_name(target, a.name, where, project)
    if not name:
        steps.close(False)
        raise Stop(f"{a.name} and the next 19 names are all in use.", f"Pick another name: {clouds.CMD} --name my-platform")
    steps.done(label=f"Name: {name}" + (f"  ({a.name} is in use)" if name != a.name else ""))
    steps.close()

    rows = [("Cloud", f"{c['label']} ({who})"), (c["where_label"], where), ("Platform", dict((k, l) for k, l, _ in ENGINES)[engine]),
            ("Server", f"{dict((k, l) for k, l, _ in SIZES)[size]} ({c['sizes'][size]})"), ("Name", name)]
    if project:
        rows.insert(1, ("Project", project))
    summary(rows, target, name)
    if not a.yes and not ui.confirm("\nCreate it now?"):
        ui.write(ui.dim("\n  Nothing was created."))
        return 0

    record = {"cloud": target, "name": name, "where": where, "project": project, "engine": engine, "created": int(time.time())}
    save(name, record)
    ui.write()
    return create(target, clouds.deploy_args(target, engine, size, where, name, project), record)


def deploy_script(cloud: str):
    """The bundled script in an installed package; the repository's own when run from a checkout."""
    bundled = resources.files("voicelabel") / "deploy" / cloud / "deploy.sh"
    return bundled if bundled.is_file() else Path(__file__).resolve().parents[2] / "deploy" / cloud / "deploy.sh"


def create(cloud: str, args: List[str], record: Dict) -> int:
    """Runs the deploy script in progress mode and draws its steps."""
    name = record["name"]
    log_path = state_dir() / f"{name}.log"
    tail: List[str] = []
    steps = ui.Steps()
    env = {**os.environ, "RB_PROGRESS": "1"}
    with resources.as_file(deploy_script(cloud)) as path, open(log_path, "w") as log:
        os.chmod(log_path, 0o600)
        # Its own session: Ctrl+C reaches only this program, which then stops the script cleanly.
        p = subprocess.Popen(["sh", str(path), *args], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env=env, start_new_session=True)
        try:
            assert p.stdout
            for raw in p.stdout:
                line = raw.rstrip("\n")
                if line.startswith("@step "):
                    steps.start(line[6:])
                elif line.startswith("@result "):
                    _, key, value = (line.split(" ", 2) + [""])[:3]
                    record[key] = value
                    save(name, record)
                else:
                    log.write(line + "\n")
                    if line.strip():
                        tail.append(line)
            code = p.wait()
            p.stdout.close()
        except KeyboardInterrupt:
            os.killpg(p.pid, signal.SIGTERM)
            p.wait()
            if p.stdout:
                p.stdout.close()
            steps.close(False)
            return interrupted(record)
    if code != 0:
        steps.close(False)
        title, hint = clouds.hint_for("\n".join(tail))
        ui.error(title, hint, tail)
        ui.write(ui.dim("  Full log: ") + str(log_path))
        return offer_cleanup(record)
    steps.close()
    show_link(record)
    return 0


def show_link(record: Dict) -> None:
    link, name = record.get("link", ""), record["name"]
    ready = record.get("ready") == "yes"
    ui.write()
    if ready:
        ui.box([ui.good(f"{ui.TICK} Your platform is ready."), "", "Open this private link to add your name, logo, colors and admin account:"], title="Done", tone=ui.good)
    else:
        ui.box([ui.warn("The server is up; the platform is still starting."), "", "Open this link in a few minutes, or check with: " + ui.bold(f"{clouds.CMD} status {name}")], title="Almost there", tone=ui.warn)
    # Outside the box, on its own line, so the terminal can make it clickable.
    ui.write(f"\n  {ui.accent(link)}\n")
    ui.note("Keep it private: anyone who has it can create the admin account. It works until the admin exists.")
    ui.write()
    if record.get("ip"):
        ui.write(f"  {ui.DOT} Your own domain: point its A record at {ui.bold(record['ip'])},\n    then enter the domain on the setup page.")
    ui.write(f"  {ui.DOT} See this again:  {ui.bold(f'{clouds.CMD} status {name}')}")
    ui.write(f"  {ui.DOT} Remove it all:   {ui.bold(f'{clouds.CMD} delete {name}')}")
    ui.write()


def interrupted(record: Dict) -> int:
    ui.write()
    ui.box([ui.warn("Stopped."), "", f"{clouds.CLOUDS[record['cloud']]['label']} may already be creating the server. It keeps going on its own and is billed while it runs."], tone=ui.warn)
    return offer_cleanup(record, after_stop=True)


def offer_cleanup(record: Dict, after_stop: bool = False) -> int:
    if not ui.INTERACTIVE:
        ui.note(f"To remove what was created: {clouds.CMD} delete {record['name']}")
        return 1
    keep = "Keep it" + (", it will finish by itself" if after_stop else ", to look at it")
    pick = ui.menu("\nWhat now?", [("delete", "Delete what was created", "nothing left to pay for"), ("keep", keep, f"later: {clouds.CMD} status {record['name']}")], "delete")
    if pick == "delete":
        return remove(record)
    ui.note(f"Kept. Check it with: {clouds.CMD} status {record['name']}  Remove it with: {clouds.CMD} delete {record['name']}")
    return 1


def remove(record: Dict) -> int:
    steps = ui.Steps()
    steps.start(f"Deleting {record['name']} on {clouds.CLOUDS[record['cloud']]['label']} (a few minutes)")
    failed: List[str] = []
    for cmd, required in clouds.delete_commands(record["cloud"], record["name"], record.get("where"), record.get("project")):
        code, _, err = clouds.run(cmd, timeout=1800)
        if code and required and "not found" not in err.lower() and "does not exist" not in err.lower():
            failed.append(err.splitlines()[-1] if err else " ".join(cmd))
    steps.close(not failed)
    if failed:
        ui.error("Some parts could not be deleted.", f"Delete them in the {clouds.CLOUDS[record['cloud']]['label']} console, or try again: {clouds.CMD} delete {record['name']}", failed)
        return 1
    forget(record["name"])
    ui.write(ui.good(f"\n  {ui.TICK} Deleted. Nothing from {record['name']} is left running.\n"))
    return 0


# ---- this server ------------------------------------------------------------------------


def install_here(engine: str) -> int:
    if not sys.platform.startswith("linux") or not Path("/etc/os-release").exists():
        raise Stop("Installing here needs an Ubuntu server.", "Pick a cloud instead, or run this on your Ubuntu 22.04 or 24.04 server.")
    if "ubuntu" not in Path("/etc/os-release").read_text().lower():
        raise Stop("This server is not Ubuntu.", "The platform installs on Ubuntu 22.04 or 24.04. Pick a cloud instead to get one.")
    ui.write()
    if not ui.confirm("Install the platform on this server now?"):
        ui.write(ui.dim("\n  Nothing was installed."))
        return 0
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "install.sh")
        try:
            with urllib.request.urlopen(INSTALL_URL, timeout=30) as r, open(path, "wb") as f:  # noqa: S310 - fixed HTTPS URL
                f.write(r.read())
        except OSError as e:
            raise Stop("Could not download the installer.", "Check that this server can reach github.com, then try again.", [str(e)])
        root = [] if os.geteuid() == 0 else ["sudo"]
        return subprocess.call([*root, "sh", path, "--engine", engine])


# ---- status, list, delete ---------------------------------------------------------------


def pick_saved(name: Optional[str]) -> Dict:
    items = saved()
    if name:
        rec = load(name)
        if not rec:
            raise Stop(f"No saved server named {name} in this terminal.", f"See them with: {clouds.CMD} list. A server made elsewhere can be deleted in its cloud's console.")
        return rec
    if not items:
        raise Stop("No servers made from this terminal yet.", f"Make one with: {clouds.CMD}")
    if len(items) == 1:
        return items[0]
    return load(ui.menu("Which server?", [(r["name"], r["name"], f"{clouds.CLOUDS[r['cloud']]['label']}, {r.get('where', '')}") for r in items], items[-1]["name"])) or {}


def status(a: argparse.Namespace) -> int:
    rec = pick_saved(a.name)
    steps = ui.Steps()
    steps.start("Checking the platform answers")
    rec["ready"] = "yes" if rec.get("link") and is_up(rec["link"]) else "no"
    steps.close(rec["ready"] == "yes")
    if not rec.get("link"):
        raise Stop("This server never got as far as a setup link.", f"Remove it with: {clouds.CMD} delete {rec['name']}, then run {clouds.CMD} again.")
    show_link(rec)
    return 0


def list_saved(_: argparse.Namespace) -> int:
    items = saved()
    if not items:
        ui.write(ui.dim(f"  No servers made from this terminal yet. Make one with: {clouds.CMD}"))
        return 0
    for r in items:
        ui.write(f"  {ui.bold(r['name'])}  {clouds.CLOUDS[r['cloud']]['label']}, {r.get('where') or ''}, {r.get('engine', '')}  {ui.dim(r.get('ip', ''))}")
    return 0


def delete(a: argparse.Namespace) -> int:
    rec = pick_saved(a.name)
    ui.write()
    ui.box([f"This deletes {rec['name']} on {clouds.CLOUDS[rec['cloud']]['label']}: the server, its IP and firewall rules, and every agent, call and recording on it.", ("This cannot be undone.", ui.bad)], tone=ui.bad)
    if not a.yes and ui.text(f"Type {rec['name']} to delete it") != rec["name"]:
        ui.write(ui.dim("\n  Nothing was deleted."))
        return 1
    return remove(rec)


# ---- entry ------------------------------------------------------------------------------


def parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="voicelabel", description="Put a branded voice AI platform on a cloud or a server. Run with no options for a guided setup.")
    p.add_argument("--version", action="version", version=f"voicelabel {__version__}")
    sub = p.add_subparsers(dest="command")
    d = sub.add_parser("deploy", help="create a server and install the platform (the default)")
    d.add_argument("target", nargs="?", choices=[*clouds.CLOUDS, "server"])
    d.add_argument("--engine", choices=[k for k, _, _ in ENGINES])
    d.add_argument("--size", choices=[k for k, _, _ in SIZES])
    d.add_argument("--where", help="region, location or zone")
    d.add_argument("--project", help="Google Cloud project")
    d.add_argument("--name", default="voice-platform")
    d.add_argument("--yes", action="store_true", help="create without asking to confirm")
    for cmd, help_text in (("status", "show the setup link and whether the platform answers"), ("delete", "remove a server and everything created with it")):
        s = sub.add_parser(cmd, help=help_text)
        s.add_argument("name", nargs="?")
        if cmd == "delete":
            s.add_argument("--yes", action="store_true", help="do not ask to confirm")
    sub.add_parser("list", help="servers made from this terminal")
    return p


def main(argv: Optional[Sequence[str]] = None) -> int:
    if sys.version_info < (3, 9):
        print("voicelabel needs Python 3.9 or newer.", file=sys.stderr)
        return 1
    argv = list(sys.argv[1:] if argv is None else argv)
    if not argv or (argv[0].startswith("-") and argv[0] not in ("-h", "--help", "--version")):
        argv = ["deploy", *argv]
    a = parser().parse_args(argv)
    handlers = {"deploy": deploy, "status": status, "list": list_saved, "delete": delete}
    try:
        return handlers[a.command](a)
    except Stop as e:
        ui.error(e.title, e.hint, e.details)
        return 1
    except (KeyboardInterrupt, EOFError):
        ui.write(ui.dim("\n\n  Cancelled." + (" Nothing was created." if a.command == "deploy" else "")))
        return 130
