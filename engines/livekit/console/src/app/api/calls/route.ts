// Call history, newest first.
import { listCalls } from "@/lib/server/calls";
import { requireUser } from "@/lib/server/http";

export const runtime = "nodejs";

export function GET(req: Request) {
  const me = requireUser(req, "calls.read");
  if (me instanceof Response) return me;
  return Response.json({ calls: listCalls() });
}
