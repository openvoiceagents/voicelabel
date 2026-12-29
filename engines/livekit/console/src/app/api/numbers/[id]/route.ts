// One phone number: choose its agent, or remove it.
import { InputError } from "@/lib/server/errors";
import { body, handle, idParam, requireUser } from "@/lib/server/http";
import { agentChoice, removeNumber, setNumberAgent } from "@/lib/server/numbers";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export function PATCH(req: Request, ctx: Ctx) {
  return handle(async () => {
    const me = requireUser(req, "numbers.write");
    if (me instanceof Response) return me;
    const id = idParam((await ctx.params).id);
    if (!id || !(await setNumberAgent(id, agentChoice((await body(req)).agent_id)))) throw new InputError("Phone number not found.", 404);
    return new Response(null, { status: 204 });
  });
}

export function DELETE(req: Request, ctx: Ctx) {
  return handle(async () => {
    const me = requireUser(req, "numbers.write");
    if (me instanceof Response) return me;
    const id = idParam((await ctx.params).id);
    if (!id || !(await removeNumber(id))) throw new InputError("Phone number not found.", 404);
    return new Response(null, { status: 204 });
  });
}
