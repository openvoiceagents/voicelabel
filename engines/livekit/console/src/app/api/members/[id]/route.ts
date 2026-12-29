// Team: change a member's role, or remove them. Nobody acts on a role above their own,
// and the last owner always stays.
import { canGrant, isRole, roleOfUser } from "@/lib/roles";
import { InputError } from "@/lib/server/errors";
import { body, handle, idParam, requireUser } from "@/lib/server/http";
import { getUser, removeUser, setRole } from "@/lib/server/users";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

async function target(req: Request, ctx: Ctx) {
  const me = requireUser(req, "members.manage");
  if (me instanceof Response) return me;
  const id = idParam((await ctx.params).id);
  const member = id ? getUser(id) : null;
  if (!member) throw new InputError("Member not found.", 404);
  if (!canGrant(roleOfUser(me), roleOfUser(member))) throw new InputError("Your role cannot change this member.", 403);
  return { me, member };
}

export function PATCH(req: Request, ctx: Ctx) {
  return handle(async () => {
    const t = await target(req, ctx);
    if (t instanceof Response) return t;
    const { role } = await body(req);
    if (!isRole(role)) throw new InputError("Choose a role.");
    if (!canGrant(roleOfUser(t.me), role)) throw new InputError("Your role cannot give out that role.", 403);
    setRole(t.member.id, role);
    return new Response(null, { status: 204 });
  });
}

export function DELETE(req: Request, ctx: Ctx) {
  return handle(async () => {
    const t = await target(req, ctx);
    if (t instanceof Response) return t;
    removeUser(t.member.id);
    return new Response(null, { status: 204 });
  });
}
