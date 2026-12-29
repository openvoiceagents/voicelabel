// Team: list members, and add one (there is no public sign-up).
import { canGrant, isRole, ROLE_DESCRIPTIONS, ROLES, roleOfUser } from "@/lib/roles";
import { InputError } from "@/lib/server/errors";
import { body, handle, requireUser } from "@/lib/server/http";
import { passwordProblem } from "@/lib/server/password";
import { createUser, listUsers } from "@/lib/server/users";

export const runtime = "nodejs";

export function GET(req: Request) {
  const me = requireUser(req, "members.read");
  if (me instanceof Response) return me;
  const manage = requireUser(req, "members.manage");
  const mine = roleOfUser(me);
  return Response.json({
    me: me.id,
    can_manage: !(manage instanceof Response),
    members: listUsers().map(({ id, email, role, created_at }) => ({ id, email, role, created_at })),
    roles: ROLES.map((role) => ({ role, description: ROLE_DESCRIPTIONS[role], assignable: !(manage instanceof Response) && canGrant(mine, role) })),
  });
}

export function POST(req: Request) {
  return handle(async () => {
    const me = requireUser(req, "members.manage");
    if (me instanceof Response) return me;
    const { email, role, password } = await body(req);
    if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw new InputError("Enter a valid email address.");
    if (!isRole(role)) throw new InputError("Choose a role.");
    if (!canGrant(roleOfUser(me), role)) throw new InputError("Your role cannot give out that role.", 403);
    if (listUsers().some((u) => u.email.toLowerCase() === email.trim().toLowerCase())) throw new InputError("That person is already a member.", 409);
    const problem = passwordProblem(password);
    if (problem) throw new InputError(`Starting password: ${problem}`);
    const user = await createUser(email, password as string, role);
    return Response.json({ user_id: user.id, created_account: true }, { status: 201 });
  });
}
