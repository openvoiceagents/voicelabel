"""Turns an agent's saved settings into the plugin to load for each service, with its
arguments. Standard library only, so it is tested without the plugins installed.

Every service is built from its plugin directly with the owner's own key: a model given
as a bare string would go through LiveKit's hosted gateway instead.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

# provider id -> (plugin module, class, the console's name for its key)
PLUGINS: dict[str, dict[str, tuple[str, str, str]]] = {
    "llm": {"openai": ("openai", "LLM", "OPENAI_API_KEY"), "custom": ("openai", "LLM", "CUSTOM_LLM_API_KEY")},
    "stt": {"deepgram": ("deepgram", "STT", "DEEPGRAM_API_KEY"), "openai": ("openai", "STT", "OPENAI_API_KEY")},
    "tts": {"cartesia": ("cartesia", "TTS", "CARTESIA_API_KEY"), "openai": ("openai", "TTS", "OPENAI_API_KEY")},
}
KIND_NAMES = {"llm": "language model", "stt": "speech to text", "tts": "text to speech"}


class SettingsError(Exception):
    """The agent's settings cannot work; the message says what the owner should fix."""


@dataclass(frozen=True)
class Service:
    module: str  # livekit.plugins.<module>
    cls: str
    kwargs: dict[str, Any]


def service(kind: str, settings: dict[str, Any]) -> Service:
    choice = str(settings.get(kind) or "")
    provider, _, model = choice.partition("/")
    plugin = PLUGINS[kind].get(provider)
    if not plugin or not model:
        raise SettingsError(f"Choose a service and model for {KIND_NAMES[kind]} on the agent's page.")
    module, cls, key_name = plugin
    keys: dict[str, str] = settings.get("keys") or {}
    kwargs: dict[str, Any] = {"model": model}
    if provider == "custom":
        base_url = keys.get("CUSTOM_LLM_BASE_URL")
        if not base_url:
            raise SettingsError("Add your own server's address in Settings > Providers.")
        kwargs["base_url"] = base_url
        # Many self-hosted servers need no key; the client library still wants one.
        kwargs["api_key"] = keys.get(key_name) or "none"
    else:
        if not keys.get(key_name):
            raise SettingsError(f"Add a key for {provider} in Settings > Providers.")
        kwargs["api_key"] = keys[key_name]
    language = str(settings.get("language") or "en")
    if kind == "stt" or (kind == "tts" and provider == "cartesia"):
        kwargs["language"] = language
    voice = str(settings.get("voice") or "")
    if kind == "tts" and voice:
        kwargs["voice"] = voice
    return Service(module, cls, kwargs)


def services(settings: dict[str, Any]) -> dict[str, Service]:
    return {kind: service(kind, settings) for kind in ("stt", "llm", "tts")}
