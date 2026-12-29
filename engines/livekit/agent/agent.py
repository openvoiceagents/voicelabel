"""The agent program: answers each call the LiveKit server sends it, as the agent the
call's phone number (or test call) names, and reports the call to the console.

  python agent.py download-files   # once, in the image: the voice activity model
  python agent.py start            # serve calls

Needs LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET, CONSOLE_URL and AGENT_TOKEN.
Provider keys come from the console per call, so a key changed in Settings > Providers
applies to the next call without a restart.
"""

from __future__ import annotations

import importlib
import json
import logging
import os
from typing import Any
from urllib.parse import urlparse

import aiohttp
from livekit.agents import Agent, AgentServer, AgentSession, ConversationItemAddedEvent, JobContext, JobProcess, cli
from livekit.plugins import silero

from services import SettingsError, services

WORKER_NAME = "voice-agent"  # the console sends calls to this name (lib/server/livekit.ts)
log = logging.getLogger("voice-agent")

# A branded platform never reports to LiveKit's hosted services. The framework does so
# only for a *.livekit.cloud server or when these are set, so clear them and refuse one.
for name in ("LIVEKIT_OBSERVABILITY_URL", "LIVEKIT_HOSTED_LOGS"):
    os.environ.pop(name, None)
if (urlparse(os.environ.get("LIVEKIT_URL", "")).hostname or "").endswith((".livekit.cloud", ".livekit.run")):
    raise SystemExit("LIVEKIT_URL points at LiveKit's hosted service; this program serves the platform's own server.")

CONSOLE_URL = os.environ.get("CONSOLE_URL", "http://console:3000").rstrip("/")


def _headers() -> dict[str, str]:
    return {"Authorization": f"Bearer {os.environ['AGENT_TOKEN']}"}


async def console_get(path: str) -> dict[str, Any]:
    async with aiohttp.ClientSession() as http, http.get(CONSOLE_URL + path, headers=_headers(), timeout=aiohttp.ClientTimeout(total=10)) as res:
        res.raise_for_status()
        return await res.json()


async def console_post(path: str, body: dict[str, Any]) -> None:
    try:
        async with aiohttp.ClientSession() as http, http.post(CONSOLE_URL + path, json=body, headers=_headers(), timeout=aiohttp.ClientTimeout(total=10)) as res:
            res.raise_for_status()
    except Exception:
        log.exception("could not report to the console: %s", path)


def build(spec: Any) -> Any:
    plugin = importlib.import_module(f"livekit.plugins.{spec.module}")
    return getattr(plugin, spec.cls)(**spec.kwargs)


def prewarm(proc: JobProcess) -> None:
    proc.userdata["vad"] = silero.VAD.load()


server = AgentServer(setup_fnc=prewarm)


@server.rtc_session(agent_name=WORKER_NAME)
async def answer(ctx: JobContext) -> None:
    meta = json.loads(ctx.job.metadata or "{}")
    agent_id = int(meta.get("agent_id") or 0)
    await ctx.connect()
    if not agent_id:
        log.error("call in %s names no agent; hanging up", ctx.room.name)
        ctx.shutdown("no agent")
        return

    settings = await console_get(f"/api/worker/agents/{agent_id}")
    try:
        svc = services(settings)
    except SettingsError as e:
        log.error("agent %s cannot answer: %s", agent_id, e)
        ctx.shutdown(str(e))
        return

    # Phone calls are recorded from LiveKit's events; test calls start here.
    if meta.get("direction") == "test":
        await console_post("/api/worker/calls", {"event": "start", "room": ctx.room.name, "agent_id": agent_id, "direction": "test", "caller": str(meta.get("caller") or "")})

    transcript: list[dict[str, str]] = []

    session = AgentSession(stt=build(svc["stt"]), llm=build(svc["llm"]), tts=build(svc["tts"]), vad=ctx.proc.userdata["vad"])

    @session.on("conversation_item_added")
    def _added(ev: ConversationItemAddedEvent) -> None:
        role = getattr(ev.item, "role", None)
        text = ev.item.text_content if hasattr(ev.item, "text_content") else None
        if role in ("assistant", "user") and text:
            transcript.append({"role": "agent" if role == "assistant" else "caller", "text": text})

    async def report() -> None:
        await console_post("/api/worker/calls", {"event": "end", "room": ctx.room.name, "agent_id": agent_id, "transcript": transcript})

    ctx.add_shutdown_callback(report)

    await session.start(room=ctx.room, agent=Agent(instructions=settings.get("instructions") or "You are a helpful voice agent. Keep answers short."))
    greeting = (settings.get("greeting") or "").strip()
    if greeting:
        await session.say(greeting)
    else:
        await session.generate_reply(instructions="Greet the caller briefly and ask how you can help.")


if __name__ == "__main__":
    cli.run_app(server)
