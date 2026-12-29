// API keys: list (without the keys) and create (the key is shown once).
import { InputError } from "@/lib/server/errors";
import { createApiKey, listApiKeys } from "@/lib/server/apiKeys";
import { body, handle, requireUser } from "@/lib/server/http";

export const runtime = "nodejs";

export function GET(req: Request) {
  const me = requireUser(req, "api_keys.manage");
  if (me instanceof Response) return me;
  return Response.json({ keys: listApiKeys() });
}

export function POST(req: Request) {
  return handle(async () => {
    const me = requireUser(req, "api_keys.manage");
    if (me instanceof Response) return me;
    const { name } = await body(req);
    const n = typeof name === "string" ? name.trim() : "";
    if (!n || n.length > 80) throw new InputError("Name the key (up to 80 characters), so you know later what uses it.");
    return Response.json(createApiKey(n, me.id), { status: 201 });
  });
}
