// For the agent program: a call started (test calls from the console have no phone
// event), and a call ended with its transcript.
import { callEnded, callStarted, saveTranscript, type Turn } from "@/lib/server/calls";
import { body, fail } from "@/lib/server/http";
import { requireWorker } from "@/lib/server/worker";

export const runtime = "nodejs";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

export async function POST(req: Request) {
  const denied = requireWorker(req);
  if (denied) return denied;
  const b = await body(req);
  const room = str(b.room, 200);
  if (!room) return fail("room is required.");
  const agentId = Number(b.agent_id);
  if (b.event === "start") {
    callStarted({ room, agentId: Number.isSafeInteger(agentId) && agentId > 0 ? agentId : null, direction: str(b.direction, 16) || "inbound", caller: str(b.caller, 40), callee: str(b.callee, 40) });
  } else if (b.event === "end") {
    const turns: Turn[] = (Array.isArray(b.transcript) ? b.transcript : [])
      .filter((t): t is Turn => !!t && (t.role === "agent" || t.role === "caller") && typeof t.text === "string")
      .slice(0, 2000)
      .map((t) => ({ role: t.role, text: t.text.slice(0, 4000) }));
    saveTranscript(room, turns);
    callEnded(room);
  } else return fail("event is start or end.");
  return new Response(null, { status: 204 });
}
