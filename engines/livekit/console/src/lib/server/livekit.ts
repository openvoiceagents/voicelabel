// The console's connection to the LiveKit server on the platform's private network.
import { SipClient, WebhookReceiver } from "livekit-server-sdk";

/** url: the server on the private network. publicUrl: where browsers reach it (wss://<domain>). */
export function livekitSettings() {
  const key = process.env.LIVEKIT_API_KEY;
  const secret = process.env.LIVEKIT_API_SECRET;
  if (!key || !secret) throw new Error("LIVEKIT_API_KEY and LIVEKIT_API_SECRET are missing; re-run the installer.");
  const site = process.env.RB_PUBLIC_URL;
  const publicUrl = process.env.LIVEKIT_PUBLIC_URL || (site ? site.replace(/^http/, "ws").replace(/\/+$/, "") : "ws://localhost:7880");
  return { url: process.env.LIVEKIT_URL || "http://livekit:7880", publicUrl, key, secret };
}

export function sip(): SipClient {
  const s = livekitSettings();
  return new SipClient(s.url, s.key, s.secret);
}

export function webhooks(): WebhookReceiver {
  const s = livekitSettings();
  return new WebhookReceiver(s.key, s.secret);
}

/** The worker name the agent program registers; calls are sent to it by name. */
export const AGENT_WORKER = "voice-agent";
