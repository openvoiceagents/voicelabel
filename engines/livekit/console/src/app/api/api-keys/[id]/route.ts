// Revoke an API key: programs using it stop working at once.
import { deleteApiKey } from "@/lib/server/apiKeys";
import { fail, idParam, requireUser } from "@/lib/server/http";

export const runtime = "nodejs";

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = requireUser(req, "api_keys.manage");
  if (me instanceof Response) return me;
  const id = idParam((await ctx.params).id);
  return id && deleteApiKey(id) ? new Response(null, { status: 204 }) : fail("Key not found.", 404);
}
