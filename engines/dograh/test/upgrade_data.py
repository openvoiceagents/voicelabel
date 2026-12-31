#!/usr/bin/env python3
"""Owner data for the upgrade test: what an owner would lose if an update broke it.

  python3 -I upgrade_data.py seed   # on the published release: an agent, a key, a default model setup, a member
  python3 -I upgrade_data.py check  # after updating to the new build: all of it unchanged, sign-up still closed

Signs in as the admin the smoke test created (RB_UI_EMAIL, RB_UI_PASSWORD) at RB_UI_URL.
The Sarvam key is made up on purpose: Dograh saves it without calling Sarvam, and no call is made.
"""
import json
import os
import sys
import urllib.error
import urllib.request

BASE = os.environ.get("RB_UI_URL", "http://localhost").rstrip("/") + "/api/v1"
STATE = os.environ.get("RB_UPGRADE_STATE", "/tmp/rb-upgrade-data.json")
MEMBER = "member@example.com"
AGENT = {
    "nodes": [
        {"id": "start-1", "type": "startCall", "position": {"x": 0, "y": 0},
         "data": {"name": "Start", "prompt": "Greet the caller and ask how you can help."}},
        {"id": "end-1", "type": "endCall", "position": {"x": 0, "y": 160},
         "data": {"name": "End", "prompt": "Thank the caller and say goodbye."}},
    ],
    "edges": [{"id": "edge-1", "source": "start-1", "target": "end-1",
               "data": {"label": "End", "condition": "The caller has no more questions"}}],
}


def call(method: str, path: str, body=None, token: str = ""):
    data = None if body is None else json.dumps(body).encode()
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=60) as res:
            raw = res.read()
            return res.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(errors="replace")[:300]


def ok(status_body, what: str):
    status, body = status_body
    if status >= 300:
        sys.exit(f"UPGRADE CHECK FAILED: {what}: HTTP {status} {body}")
    return body


def sign_in() -> str:
    creds = {"email": os.environ["RB_UI_EMAIL"], "password": os.environ["RB_UI_PASSWORD"]}
    return ok(call("POST", "/auth/login", creds), "admin sign-in")["token"]


def shape(definition: dict) -> list:
    """What an owner wrote, ignoring fields a newer version may add."""
    return sorted((n["id"], n["type"], n["data"].get("prompt")) for n in definition["nodes"])


def seed():
    token = sign_in()
    agent = ok(call("POST", "/workflow/create/definition",
                    {"name": "Upgrade check", "workflow_definition": AGENT}, token), "create an agent")
    key = ok(call("POST", "/model-connections/provider-connections",
                  {"name": "Sarvam", "provider": "sarvam", "credentials": {"api_key": "rb-ci-not-a-real-key"}},
                  token), "save a provider key")
    pick = {"provider_connection_uuid": key["uuid"], "settings": {}}
    setup = ok(call("POST", "/model-connections/model-configurations",
                    {"name": "Upgrade check", "configuration": {"llm": pick, "stt": pick, "tts": pick}}, token),
               "save a model setup")
    ok(call("PUT", "/model-connections/default",
            {"model_configuration_uuid": setup["uuid"]}, token), "make it the organization default")
    ok(call("POST", "/organizations/members",
            {"email": MEMBER, "role": "editor", "password": "Upgrade-check-1234"}, token), "add a member")
    with open(STATE, "w") as f:
        json.dump({"agent": agent["id"], "shape": shape(AGENT), "key": key["uuid"], "setup": setup["uuid"]}, f)
    print("seeded: an agent, a provider key, a default model setup and a member")


def check():
    want = json.load(open(STATE))
    token = sign_in()
    agent = ok(call("GET", f"/workflow/fetch/{want['agent']}", token=token), "read the agent")
    if shape(agent["workflow_definition"]) != [tuple(x) for x in want["shape"]]:
        sys.exit("UPGRADE CHECK FAILED: the agent's workflow changed")
    keys = ok(call("GET", "/model-connections/provider-connections", token=token), "list provider keys")
    if want["key"] not in {k["uuid"] for k in keys}:
        sys.exit("UPGRADE CHECK FAILED: the provider key is gone")
    default = ok(call("GET", "/model-connections/default", token=token), "read the default")
    if default.get("model_configuration_uuid") != want["setup"]:
        sys.exit("UPGRADE CHECK FAILED: the organization default model setup changed")
    members = ok(call("GET", "/organizations/members", token=token), "list members")
    if MEMBER not in json.dumps(members):
        sys.exit("UPGRADE CHECK FAILED: the team member is gone")
    status, _ = call("POST", "/auth/signup", {"email": "stranger@example.com", "password": "Stranger-1234"})
    if status != 403:
        sys.exit(f"UPGRADE CHECK FAILED: public sign-up is open again (HTTP {status})")
    print("owner data intact; public sign-up still closed")


if __name__ == "__main__":
    {"seed": seed, "check": check}[sys.argv[1]]()
