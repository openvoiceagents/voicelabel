// Sign-in sessions: a random token in an httpOnly cookie; the database keeps only its hash.
import { createHash, randomBytes } from "node:crypto";

import { cookies } from "next/headers";

import { db } from "./db";
import { getUser, type User } from "./users";

export const SESSION_COOKIE = "rb_session";
const DAYS = 30;
const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export function createSession(userId: number): { token: string; maxAge: number } {
  const token = randomBytes(32).toString("base64url");
  const maxAge = DAYS * 86400;
  db().prepare("DELETE FROM sessions WHERE expires_at < ?").run(Date.now());
  db().prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").run(hashToken(token), userId, Date.now() + maxAge * 1000);
  return { token, maxAge };
}

export function endSession(token: string): void {
  db().prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
}

export function userForToken(token: string | null | undefined): User | null {
  if (!token) return null;
  const row = db().prepare("SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > ?").get(hashToken(token), Date.now()) as { user_id: number } | undefined;
  return row ? getUser(row.user_id) : null;
}

/** The token from "Authorization: Bearer" (the brand layer's check) or the session cookie. */
export function tokenFrom(req: Request): string | null {
  const h = req.headers.get("authorization");
  if (h?.toLowerCase().startsWith("bearer ")) return h.slice(7).trim() || null;
  const m = (req.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}

/** The signed-in user for a page or server component. */
export async function currentUser(): Promise<User | null> {
  return userForToken((await cookies()).get(SESSION_COOKIE)?.value);
}

/** Cookie settings: Secure whenever the platform is reached over HTTPS. */
export function cookieOptions(req: Request, maxAge: number) {
  const https = req.headers.get("x-forwarded-proto") === "https" || new URL(req.url).protocol === "https:";
  return { httpOnly: true, sameSite: "lax" as const, secure: https, path: "/", maxAge };
}
