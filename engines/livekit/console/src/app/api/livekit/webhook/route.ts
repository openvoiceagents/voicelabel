// Room events from the LiveKit server (livekit.yaml "webhook"), signed with the API
// secret. A phone caller joining starts a call record; the room closing ends it.
import { callEnded, callStarted } from "@/lib/server/calls";
import { fail } from "@/lib/server/http";
import { webhooks } from "@/lib/server/livekit";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const raw = await req.text();
  const event = await webhooks()
    .receive(raw, req.headers.get("authorization") ?? undefined)
    .catch(() => null);
  if (!event) return fail("Bad signature.", 401);
  const room = event.room?.name ?? "";
  const p = event.participant;
  // ParticipantInfo_Kind.SIP is 3.
  if (event.event === "participant_joined" && room && p && p.kind === 3) {
    const a = p.attributes ?? {};
    const agentId = Number(a["rb.agent_id"]);
    callStarted({ room, agentId: Number.isSafeInteger(agentId) && agentId > 0 ? agentId : null, direction: "inbound", caller: a["sip.phoneNumber"] ?? "", callee: a["sip.trunkPhoneNumber"] ?? "" });
  }
  if (event.event === "room_finished" && room) callEnded(room);
  return new Response(null, { status: 204 });
}
