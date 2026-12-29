// Creates the first account, the owner, for the setup wizard. Works only while there are no
// accounts and only with the setup token from the platform's .env; there is no sign-up.
import { timingSafeEqual } from "node:crypto";

import { body, fail } from "@/lib/server/http";
import { passwordProblem, verifyPassword } from "@/lib/server/password";
import { countUsers, createUser, findForLogin } from "@/lib/server/users";

export const runtime = "nodejs";

function tokenOk(req: Request): boolean {
  const want = process.env.CONSOLE_SETUP_TOKEN ?? "";
  const got = req.headers.get("x-setup-token") ?? "";
  return want.length >= 32 && got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

export async function POST(req: Request) {
  if (!tokenOk(req)) return fail("Not allowed.", 403);
  const { email, password } = await body(req);
  if (typeof email !== "string" || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Enter a valid email.");
  const problem = passwordProblem(password);
  if (problem) return fail(problem);
  if (countUsers() > 0) {
    // A retry after a failure further on: the same owner with the same password is fine.
    const existing = findForLogin(email);
    if (existing && existing.role === "owner" && (await verifyPassword(password as string, existing.password_hash))) {
      return Response.json({ user: { id: existing.id } });
    }
    return fail("The admin account already exists.", 409);
  }
  const user = await createUser(email, password as string, "owner");
  return Response.json({ user: { id: user.id } });
}
