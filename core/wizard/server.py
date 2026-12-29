#!/usr/bin/env python3
"""Setup wizard: the first page a new owner sees.

Serves one form (name, logo, color, look, admin account, domain), then, once the
platform is up, applies the brand and creates the admin through the engine's
hooks. The host-side finisher (core/installer/finish.sh) does the rest.

Standard library only. State shared with the finisher lives in /state:
  progress.json  written by the finisher: {"phase": "pulling"|"starting"|"ready"|"failed", "message"}
  setup.json     written here once the admin exists: {"domain"}
  finished.json  written by the finisher when the platform is live: {"url", "image_tag", "note"}
"""

import base64
import hmac
import html
import json
import os
import re
import subprocess
import threading
import time
from http import cookies
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
STATE = Path(os.environ.get("RB_STATE_DIR", "/state"))
TOKEN = os.environ.get("RB_SETUP_TOKEN", "")
ENGINE = os.environ.get("RB_ENGINE", "")
HOOKS = Path(os.environ.get("RB_HOOKS_DIR", f"/app/engines/{ENGINE}/hooks"))
PUBLIC_URL = os.environ.get("RB_PUBLIC_URL", "").rstrip("/")
MAX_BODY = 6 * 1024 * 1024
EMAIL = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
DOMAIN = re.compile(r"^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$")
# In the image these sit next to this file; in the repo, where the repo keeps them.
SCHEMA_FILE = next(p for p in (HERE / "schema.json", HERE.parent / "brand/schema.json") if p.exists())
LOOKS_DIR = next(p for p in (HERE / "looks", HERE.parent / "runtime/next/looks") if p.exists())
SCHEMA = json.loads(SCHEMA_FILE.read_text())
IMAGE_TYPES = {"image/png", "image/jpeg", "image/webp", "image/svg+xml", "image/x-icon", "image/vnd.microsoft.icon"}

job = {"phase": "idle", "message": "", "error": ""}
job_lock = threading.Lock()


def read_json(path: Path) -> dict:
    try:
        return json.loads(path.read_text())
    except (OSError, ValueError):
        return {}


def write_json(path: Path, data: dict) -> None:
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, indent=2))
    os.chmod(tmp, 0o644)
    tmp.replace(path)


def set_job(phase: str, message: str = "", error: str = "") -> None:
    with job_lock:
        job.update(phase=phase, message=message, error=error)


def run_hook(name: str, payload: dict) -> dict:
    hook = HOOKS / name
    res = subprocess.run([str(hook)], input=json.dumps(payload).encode(), capture_output=True, timeout=180)
    if res.returncode != 0:
        detail = (res.stderr or res.stdout).decode(errors="replace").strip().splitlines()
        raise RuntimeError(detail[-1] if detail else f"{name} failed")
    out = res.stdout.decode().strip()
    return json.loads(out) if out.startswith("{") else {}


def resolve(node: dict) -> dict:
    """A schema node with its $ref folded in; the node's own keys win."""
    if "$ref" not in node:
        return node
    own = {k: v for k, v in node.items() if k != "$ref"}
    return {**resolve(SCHEMA["$defs"][node["$ref"].replace("#/$defs/", "")]), **own}


TYPES = {"string": str, "array": list, "object": dict, "boolean": bool}


def problem(node: dict, value, message: str = "This value is not valid.") -> str | None:
    """The first thing wrong with a value, as people see it; None when valid.
    Same rules as core/runtime/next/src/rb/schema.ts, for the keywords schema.json uses."""
    n = resolve(node)
    m = n.get("x-error", message)
    t = n.get("type")
    if t in ("number", "integer"):
        if isinstance(value, bool) or not isinstance(value, (int, float)) or (t == "integer" and not isinstance(value, int)):
            return m
    elif t and not isinstance(value, TYPES[t]):
        return m
    if "enum" in n and value not in n["enum"]:
        return m
    if isinstance(value, str):
        if len(value) < n.get("minLength", 0) or len(value) > n.get("maxLength", len(value)):
            return m
        if "pattern" in n and not re.search(n["pattern"], value):
            return m
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        if value < n.get("minimum", value) or value > n.get("maximum", value):
            return m
    if isinstance(value, list):
        if len(value) > n.get("maxItems", len(value)):
            return m
        for item in value if "items" in n else []:
            if e := problem(n["items"], item, m):
                return e
    if t == "object":
        for k in n.get("required", []):
            if k not in value:
                return problem(n["properties"][k], None, m)
        for k, v in value.items():
            if k not in n.get("properties", {}):
                if n.get("additionalProperties") is False:
                    return f"Unknown field: {k}."
                continue
            if e := problem(n["properties"][k], v, m):
                return e
    return None


def looks() -> list[dict]:
    """The look folders, in their order: [{"id", "name", "summary"}]."""
    found = []
    for f in sorted(LOOKS_DIR.glob("*/look.json")):
        rec = read_json(f)
        found.append({"id": f.parent.name, "name": rec.get("name", f.parent.name), "summary": rec.get("summary", ""), "order": rec.get("order", 99)})
    return sorted(found, key=lambda x: (x["order"], x["id"]))


def looks_html() -> str:
    """Radio buttons for the look picker, first one checked."""
    return "\n".join(
        f'<label class="look"><input type="radio" name="look" value="{html.escape(l["id"])}"{" checked" if i == 0 else ""}>'
        f'<b>{html.escape(l["name"])}</b><small>{html.escape(l["summary"])}</small></label>'
        for i, l in enumerate(looks())
    )


def decode_image(data_url: str, label: str) -> bytes | None:
    if not data_url:
        return None
    m = re.match(r"^data:([\w/+.-]+);base64,(.+)$", data_url, re.S)
    if not m or m.group(1) not in IMAGE_TYPES:
        raise ValueError(f"{label} must be a PNG, JPEG, WebP, SVG or ICO image.")
    try:
        raw = base64.b64decode(m.group(2), validate=True)
    except ValueError:
        raise ValueError(f"{label} could not be read.") from None
    if len(raw) > 1024 * 1024:
        raise ValueError(f"{label} is larger than 1 MB.")
    return raw


def validate(form: dict) -> tuple[dict, dict]:
    text = lambda k: str(form.get(k) or "").strip()  # noqa: E731
    brand = {"name": text("name"), "primary_color": text("primary_color"), "look": text("look") or looks()[0]["id"]}
    for key, field in (("tagline", "tagline"), ("support_email", "support_email")):
        if text(field):
            brand[key] = text(field)
    if e := problem(SCHEMA, brand):
        raise ValueError(e)
    if brand["look"] not in {l["id"] for l in looks()}:
        raise ValueError("Pick a look.")
    email = text("email").lower()
    if not EMAIL.match(email):
        raise ValueError("Enter a valid admin email.")
    password = str(form.get("password", ""))
    if len(password) < 10:
        raise ValueError("Use an admin password of at least 10 characters.")
    domain = text("domain").lower().rstrip(".")
    if domain and not DOMAIN.match(domain):
        raise ValueError("The domain looks wrong. Use a name like voice.example.com, or leave it empty.")
    assets = {}
    for key, label in (("logo", "Logo"), ("logo_dark", "Logo for dark backgrounds"), ("favicon", "Favicon")):
        raw = decode_image(text(key), label)
        if raw:
            assets[key] = base64.b64encode(raw).decode()
    return {"brand": brand, "assets": assets, "domain": domain}, {"email": email, "password": password}


def finish(setup: dict, admin: dict) -> None:
    """Waits for the platform, then applies the brand and creates the admin."""
    try:
        set_job("waiting", "Waiting for the platform to finish downloading and starting…")
        while True:
            prog = read_json(STATE / "progress.json")
            if prog.get("phase") == "ready":
                break
            if prog.get("phase") == "failed":
                raise RuntimeError(prog.get("message") or "The platform failed to start. See the install log on the server.")
            time.sleep(2)
        set_job("branding", "Applying your brand…")
        run_hook("apply-brand", {"brand": setup["brand"], "assets": setup["assets"]})
        set_job("admin", "Creating your admin account…")
        created = run_hook("create-admin", admin)
        admin.clear()  # drop the password from memory
        if not isinstance(created.get("user_id"), int):
            raise RuntimeError("The admin account was not created.")
        write_json(STATE / "setup.json", {"domain": setup["domain"]})
        set_job("finishing", "Closing public signup and switching to your platform…")
    except Exception as e:  # report any failure to the page
        set_job("error", "", str(e))


class Handler(BaseHTTPRequestHandler):
    server_version = "setup"
    sys_version = ""

    def log_message(self, fmt, *args):  # keep tokens out of logs
        pass

    def authed(self) -> bool:
        c = cookies.SimpleCookie(self.headers.get("Cookie", ""))
        v = c.get("rb_setup")
        return bool(TOKEN) and v is not None and hmac.compare_digest(v.value, TOKEN)

    def send(self, code: int, body: bytes, ctype: str, extra: dict | None = None) -> None:
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def json(self, code: int, data: dict) -> None:
        self.send(code, json.dumps(data).encode(), "application/json")

    def do_GET(self):
        path, _, query = self.path.partition("?")
        if path == "/" or path == "/setup":
            t = dict(p.split("=", 1) for p in query.split("&") if "=" in p).get("t", "")
            if t and TOKEN and hmac.compare_digest(t, TOKEN):
                # Move the token from the URL into a cookie, then drop it from the address bar.
                secure = "; Secure" if os.environ.get("RB_PUBLIC_URL", "").startswith("https://") else ""
                self.send(303, b"", "text/plain", {"Location": "/", "Set-Cookie": f"rb_setup={TOKEN}; Path=/; HttpOnly; SameSite=Strict{secure}"})
                return
            if self.authed():
                body = (HERE / "index.html").read_text().replace("<!--LOOKS-->", looks_html()).encode()
            else:
                body = (HERE / "locked.html").read_bytes()
            self.send(200, body, "text/html; charset=utf-8")
            return
        if path == "/robots.txt":
            return self.send(200, b"User-agent: *\nDisallow: /\n", "text/plain; charset=utf-8")
        if path in ("/static/app.js", "/static/app.css"):
            ctype = "text/javascript" if path.endswith(".js") else "text/css"
            self.send(200, (HERE / path.rsplit("/", 1)[1]).read_bytes(), f"{ctype}; charset=utf-8")
            return
        if path == "/setup/status":
            if not self.authed():
                return self.json(401, {"detail": "Open the setup link printed by the installer."})
            prog = read_json(STATE / "progress.json")
            fin = read_json(STATE / "finished.json")
            with job_lock:
                j = dict(job)
            return self.json(200, {"platform": prog, "job": j, "finished": fin})
        self.send(404, b"Not found", "text/plain")

    def do_POST(self):
        if self.path != "/setup/submit":
            return self.send(404, b"Not found", "text/plain")
        if not self.authed():
            return self.json(401, {"detail": "Open the setup link printed by the installer."})
        origin = self.headers.get("Origin")
        if origin and origin.rstrip("/") != PUBLIC_URL:
            return self.json(403, {"detail": "Cross-site request refused."})
        try:
            size = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            size = 0
        if size <= 0 or size > MAX_BODY:
            return self.json(413, {"detail": "The form is too large. Logos must be under 1 MB each."})
        try:
            form = json.loads(self.rfile.read(size))
            if not isinstance(form, dict):
                raise ValueError("The form could not be read.")
            setup, admin = validate(form)
        except ValueError as e:
            return self.json(400, {"detail": str(e)})
        with job_lock:
            if job["phase"] not in ("idle", "error"):
                return self.json(409, {"detail": "Setup is already running."})
            job.update(phase="queued", message="Starting…", error="")
        threading.Thread(target=finish, args=(setup, admin), daemon=True).start()
        self.json(202, {"ok": True})


if __name__ == "__main__":
    if not TOKEN or not ENGINE:
        raise SystemExit("RB_SETUP_TOKEN and RB_ENGINE must be set")
    ThreadingHTTPServer(("0.0.0.0", 8080), Handler).serve_forever()
