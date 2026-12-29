// One agent: read, save, delete (refused while phone numbers use it).
import { agentInput, deleteAgent, getAgent, updateAgent } from "@/lib/server/agents";
import { InputError } from "@/lib/server/errors";
import { body, handle, idParam, requireUser } from "@/lib/server/http";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

const agentId = async (ctx: Ctx) => {
  const id = idParam((await ctx.params).id);
  if (!id || !getAgent(id)) throw new InputError("Agent not found.", 404);
  return id;
};

export function GET(req: Request, ctx: Ctx) {
  return handle(async () => {
    const me = requireUser(req, "agents.read");
    if (me instanceof Response) return me;
    return Response.json(getAgent(await agentId(ctx)));
  });
}

export function PUT(req: Request, ctx: Ctx) {
  return handle(async () => {
    const me = requireUser(req, "agents.write");
    if (me instanceof Response) return me;
    return Response.json(updateAgent(await agentId(ctx), agentInput(await body(req))));
  });
}

export function DELETE(req: Request, ctx: Ctx) {
  return handle(async () => {
    const me = requireUser(req, "agents.write");
    if (me instanceof Response) return me;
    deleteAgent(await agentId(ctx));
    return new Response(null, { status: 204 });
  });
}
