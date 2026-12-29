// Test call: a fresh room, the agent sent into it, and a short-lived pass for the
// signed-in member's browser to join and talk.
import { randomBytes } from "node:crypto";

import { AccessToken, AgentDispatchClient } from "livekit-server-sdk";

import { getAgent } from "@/lib/server/agents";
import { InputError } from "@/lib/server/errors";
import { handle, idParam, requireUser } from "@/lib/server/http";
import { AGENT_WORKER, livekitSettings } from "@/lib/server/livekit";

export const runtime = "nodejs";

export function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const me = requireUser(req, "calls.create");
    if (me instanceof Response) return me;
    const id = idParam((await ctx.params).id);
    if (!id || !getAgent(id)) throw new InputError("Agent not found.", 404);
    const s = livekitSettings();
    const room = `test-${randomBytes(6).toString("hex")}`;
    await new AgentDispatchClient(s.url, s.key, s.secret).createDispatch(room, AGENT_WORKER, { metadata: JSON.stringify({ agent_id: id, caller: me.email, direction: "test" }) });
    const token = new AccessToken(s.key, s.secret, { identity: `member-${me.id}`, name: me.email, ttl: "15m" });
    token.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true });
    return Response.json({ url: s.publicUrl, token: await token.toJwt(), room });
  });
}
