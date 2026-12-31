#!/usr/bin/env python3
"""Owner data for the upgrade test: what an owner would lose if an update broke it.

  python3 -I upgrade_data.py seed   # on the published release: an agent, a provider key, a member
  python3 -I upgrade_data.py check  # after updating to the new build: all of it unchanged, no way to make an account

Signs in as the admin the smoke test created (RB_UI_EMAIL, RB_UI_PASSWORD) at RB_UI_URL.
The OpenAI key is made up on purpose: the console stores keys without checking them, and no call is made.
"""
import http.cookiejar
import json
import os
import sys
import urllib.error
import urllib.request

BASE = os.environ.get("RB_UI_URL", "http://localhost").rstrip("/")
STATE = os.environ.get("RB_UPGRADE_STATE", "/tmp/rb-upgrade-data.json")
MEMBER = "member@example.com"
AGENT = {
    "name": "Upgrade check",
    "instructions": "Answer questions about opening hours.",
    "greeting": "Hello, how can I help?",
    "llm": "openai/gpt-4.1-mini",
    "stt": "openai/gpt-4o-mini-transcribe",
    "tts": "openai/gpt-4o-mini-tts",
}
OPENER = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))


def call(method: str, path: str, body=None):
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(BASE + path, data=data, method=method,
                                 headers={"Content-Type": "application/json", "Origin": BASE})
    try:
        with OPENER.open(req, timeout=60) as res:
            raw = res.read()
            return res.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(errors="replace")[:300]


def ok(status_body, what: str):
    status, body = status_body
    if status >= 300:
        sys.exit(f"UPGRADE CHECK FAILED: {what}: HTTP {status} {body}")
    return body


def sign_in():
    ok(call("POST", "/api/auth/login",
            {"email": os.environ["RB_UI_EMAIL"], "password": os.environ["RB_UI_PASSWORD"]}), "admin sign-in")


def seed():
    sign_in()
    agent = ok(call("POST", "/api/agents", AGENT), "create an agent")
    ok(call("PUT", "/api/providers", {"OPENAI_API_KEY": "rb-ci-not-a-real-key"}), "save a provider key")
    ok(call("POST", "/api/members", {"email": MEMBER, "role": "editor", "password": "Upgrade-check-1234"}),
       "add a member")
    with open(STATE, "w") as f:
        json.dump({"agent": agent["id"]}, f)
    print("seeded: an agent, a provider key and a member")


def check():
    want = json.load(open(STATE))
    sign_in()
    agents = ok(call("GET", "/api/agents"), "list agents")["agents"]
    agent = next((a for a in agents if a["id"] == want["agent"]), None)
    if not agent or any(agent.get(k) != v for k, v in AGENT.items()):
        sys.exit("UPGRADE CHECK FAILED: the agent is gone or changed")
    if "OPENAI_API_KEY" not in ok(call("GET", "/api/providers"), "list provider keys")["set"]:
        sys.exit("UPGRADE CHECK FAILED: the provider key is gone")
    if MEMBER not in json.dumps(ok(call("GET", "/api/members"), "list members")):
        sys.exit("UPGRADE CHECK FAILED: the team member is gone")
    status, _ = call("POST", "/api/setup/admin", {"email": "stranger@example.com", "password": "Stranger-1234"})
    if status != 403:
        sys.exit(f"UPGRADE CHECK FAILED: an account can be made without the setup token (HTTP {status})")
    print("owner data intact; no way to make an account from outside")


if __name__ == "__main__":
    {"seed": seed, "check": check}[sys.argv[1]]()
