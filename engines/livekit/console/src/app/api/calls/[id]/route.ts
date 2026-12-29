// One call. The transcript needs calls.content.read (viewers see only the call's details).
import { getCall } from "@/lib/server/calls";
import { fail, idParam, requireUser } from "@/lib/server/http";

export const runtime = "nodejs";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = requireUser(req, "calls.read");
  if (me instanceof Response) return me;
  const id = idParam((await ctx.params).id);
  const call = id ? getCall(id) : null;
  if (!call) return fail("Call not found.", 404);
  const content = !(requireUser(req, "calls.content.read") instanceof Response);
  return Response.json({ ...call, transcript: content ? call.transcript : null });
}
