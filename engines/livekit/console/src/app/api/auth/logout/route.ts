// Sign out: ends the session and clears the cookie.
import { endSession, SESSION_COOKIE, tokenFrom } from "@/lib/server/session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const token = tokenFrom(req);
  if (token) endSession(token);
  const res = Response.json({ ok: true });
  res.headers.append("Set-Cookie", `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`);
  return res;
}
