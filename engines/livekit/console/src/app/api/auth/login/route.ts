// Sign in with email and password; sets the session cookie.
import { body, fail } from "@/lib/server/http";
import { clearFailures, clientKey, recordFailure, tooManyFailures } from "@/lib/server/limit";
import { verifyPassword } from "@/lib/server/password";
import { cookieOptions, createSession, SESSION_COOKIE } from "@/lib/server/session";
import { findForLogin } from "@/lib/server/users";

export const runtime = "nodejs";

// Compared against when the email is unknown, so both cases take as long.
const DUMMY = "scrypt$32768$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";

export async function POST(req: Request) {
  const key = clientKey(req);
  if (tooManyFailures(key)) return fail("Too many attempts. Wait 15 minutes and try again.", 429);
  const { email, password } = await body(req);
  if (typeof email !== "string" || typeof password !== "string" || password.length > 1024) return fail("Enter your email and password.");
  const user = findForLogin(email);
  const ok = await verifyPassword(password, user?.password_hash ?? DUMMY);
  if (!user || !ok) {
    recordFailure(key);
    return fail("Wrong email or password.", 401);
  }
  clearFailures(key);
  const { token, maxAge } = createSession(user.id);
  const res = Response.json({ user: { id: user.id, email: user.email, role: user.role } });
  const c = cookieOptions(req, maxAge);
  res.headers.append("Set-Cookie", `${SESSION_COOKIE}=${token}; Path=${c.path}; Max-Age=${c.maxAge}; HttpOnly; SameSite=Lax${c.secure ? "; Secure" : ""}`);
  return res;
}
