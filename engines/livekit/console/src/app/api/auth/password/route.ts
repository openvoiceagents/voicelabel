// Change your own password. Signs out your other devices.
import { body, fail, requireUser } from "@/lib/server/http";
import { passwordProblem, verifyPassword } from "@/lib/server/password";
import { cookieOptions, createSession, SESSION_COOKIE } from "@/lib/server/session";
import { findForLogin, setPassword } from "@/lib/server/users";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const user = requireUser(req);
  if (user instanceof Response) return user;
  const { current_password, new_password } = await body(req);
  const problem = passwordProblem(new_password);
  if (problem) return fail(problem);
  const row = findForLogin(user.email);
  if (typeof current_password !== "string" || !row || !(await verifyPassword(current_password, row.password_hash))) {
    return fail("The current password is incorrect.");
  }
  if (current_password === new_password) return fail("Choose a different new password.");
  await setPassword(user.id, new_password as string);
  // A fresh session for this device; the others were ended.
  const { token, maxAge } = createSession(user.id);
  const res = Response.json({ ok: true });
  const c = cookieOptions(req, maxAge);
  res.headers.append("Set-Cookie", `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${c.maxAge}; HttpOnly; SameSite=Lax${c.secure ? "; Secure" : ""}`);
  return res;
}
