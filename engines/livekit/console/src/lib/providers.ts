// The speech and language services an agent can use, each a LiveKit Agents plugin the
// agent program loads. Models are suggestions: owners can type any model the service
// offers. Keys are entered in Settings > Providers and stored encrypted.
export type Kind = "llm" | "stt" | "tts";
export type Provider = { id: string; label: string; key: string; models: string[]; voices?: string[]; url?: string };

export const PROVIDERS: Record<Kind, Provider[]> = {
  llm: [
    { id: "openai", label: "OpenAI", key: "OPENAI_API_KEY", models: ["gpt-4.1-mini", "gpt-4.1", "gpt-4o-mini"] },
    { id: "custom", label: "Your own server (OpenAI-compatible)", key: "CUSTOM_LLM_API_KEY", url: "CUSTOM_LLM_BASE_URL", models: [] },
  ],
  stt: [
    { id: "deepgram", label: "Deepgram", key: "DEEPGRAM_API_KEY", models: ["nova-3", "nova-2-phonecall"] },
    { id: "openai", label: "OpenAI", key: "OPENAI_API_KEY", models: ["gpt-4o-mini-transcribe", "whisper-1"] },
  ],
  tts: [
    { id: "cartesia", label: "Cartesia", key: "CARTESIA_API_KEY", models: ["sonic-3", "sonic-2"] },
    { id: "openai", label: "OpenAI", key: "OPENAI_API_KEY", models: ["gpt-4o-mini-tts"], voices: ["alloy", "ash", "coral", "sage", "verse"] },
  ],
};

export const KIND_LABELS: Record<Kind, string> = { llm: "Language model", stt: "Speech to text", tts: "Text to speech" };

/** Every secret name the Providers page can set (keys, and the custom server's address). */
export const SECRET_NAMES = [...new Set(Object.values(PROVIDERS).flat().flatMap((p) => (p.url ? [p.key, p.url] : [p.key])))];

/** "provider/model" as stored on an agent. */
export function parseChoice(kind: Kind, value: string): { provider: Provider; model: string } | null {
  const i = value.indexOf("/");
  const provider = PROVIDERS[kind].find((p) => p.id === value.slice(0, i));
  const model = value.slice(i + 1).trim();
  return i > 0 && provider && model ? { provider, model } : null;
}
