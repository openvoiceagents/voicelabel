// For the agent program: one agent's settings, and only the provider keys its services
// need, read when a call for it starts.
import { type Kind, parseChoice } from "@/lib/providers";
import { getAgent } from "@/lib/server/agents";
import { fail, idParam } from "@/lib/server/http";
import { getSecret } from "@/lib/server/secrets";
import { requireWorker } from "@/lib/server/worker";

export const runtime = "nodejs";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = requireWorker(req);
  if (denied) return denied;
  const id = idParam((await ctx.params).id);
  const agent = id ? getAgent(id) : null;
  if (!agent) return fail("Agent not found.", 404);
  const keys: Record<string, string> = {};
  for (const kind of ["llm", "stt", "tts"] as Kind[]) {
    const p = parseChoice(kind, agent[kind])?.provider;
    for (const name of p ? [p.key, p.url] : []) {
      const value = name ? getSecret(name) : null;
      if (name && value) keys[name] = value;
    }
  }
  return Response.json({ ...agent, keys }, { headers: { "Cache-Control": "no-store" } });
}
