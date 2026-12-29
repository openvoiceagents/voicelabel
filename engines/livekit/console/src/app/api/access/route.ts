// Who is signed in and what they may do. The brand layer asks this before a brand change.
import { ROLE_PERMISSIONS, roleOfUser } from "@/lib/roles";
import { requireUser } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(req: Request) {
  const user = requireUser(req);
  if (user instanceof Response) return user;
  const role = roleOfUser(user);
  return Response.json({ user_id: user.id, email: user.email, role, permissions: ROLE_PERMISSIONS[role] });
}
