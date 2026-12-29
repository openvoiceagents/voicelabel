"""Tests for the agent program's service mapping (agent/services.py): which plugin each
saved setting loads, with the owner's key, and clear messages when something is missing."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "agent"))
from services import SettingsError, service, services  # noqa: E402

KEYS = {"OPENAI_API_KEY": "sk-o", "DEEPGRAM_API_KEY": "dg", "CARTESIA_API_KEY": "ca"}
AGENT = {"llm": "openai/gpt-4.1-mini", "stt": "deepgram/nova-3", "tts": "cartesia/sonic-3", "language": "es", "voice": "v-1", "keys": KEYS}


class ServicesTest(unittest.TestCase):
    def test_each_service_uses_its_plugin_and_key(self):
        s = services(AGENT)
        self.assertEqual((s["llm"].module, s["llm"].cls), ("openai", "LLM"))
        self.assertEqual(s["llm"].kwargs, {"model": "gpt-4.1-mini", "api_key": "sk-o"})
        self.assertEqual(s["stt"].kwargs, {"model": "nova-3", "api_key": "dg", "language": "es"})
        self.assertEqual(s["tts"].kwargs, {"model": "sonic-3", "api_key": "ca", "language": "es", "voice": "v-1"})

    def test_openai_voice_without_language(self):
        s = service("tts", {**AGENT, "tts": "openai/gpt-4o-mini-tts", "voice": "alloy"})
        self.assertEqual(s.kwargs, {"model": "gpt-4o-mini-tts", "api_key": "sk-o", "voice": "alloy"})

    def test_own_server_needs_an_address_not_a_key(self):
        with self.assertRaisesRegex(SettingsError, "server's address"):
            service("llm", {**AGENT, "llm": "custom/llama"})
        s = service("llm", {**AGENT, "llm": "custom/llama", "keys": {"CUSTOM_LLM_BASE_URL": "http://llm:8000/v1"}})
        self.assertEqual(s.kwargs, {"model": "llama", "base_url": "http://llm:8000/v1", "api_key": "none"})

    def test_missing_key_or_choice_says_what_to_fix(self):
        with self.assertRaisesRegex(SettingsError, "key for deepgram"):
            service("stt", {**AGENT, "keys": {}})
        with self.assertRaisesRegex(SettingsError, "speech to text"):
            service("stt", {**AGENT, "stt": "nobody/x"})
        with self.assertRaisesRegex(SettingsError, "language model"):
            service("llm", {**AGENT, "llm": "openai/"})


if __name__ == "__main__":
    unittest.main()
