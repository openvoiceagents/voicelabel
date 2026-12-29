// Small helpers for the console's API routes.
import { ROLE_PERMISSIONS, roleOfUser } from "../roles";
import { userForApiKey } from "./apiKeys";
import { InputError } from "./errors";
import { tokenFrom, userForToken } from "./session";
import type { User } from "./users";

export const fail = (detail: string, status = 400) => Response.json({ detail }, { status });

export async function body(req: Request): Promise<Record<string, unknown>> {
  try {
    const b = await req.json();
    return b && typeof b === "object" ? b : {};
  } catch {
    return {};
  }
}

/** The signed-in user (or API key's owner) holding this permission, or the response to send instead. */
export function requireUser(req: Request, permission?: string): User | Response {
  const token = tokenFrom(req);
  const user = token ? (userForToken(token) ?? userForApiKey(token)) : null;
  if (!user) return fail("Sign in first.", 401);
  if (permission && !ROLE_PERMISSIONS[roleOfUser(user)].includes(permission)) return fail("Your role does not allow this.", 403);
  return user;
}

/** A route id from the path, or null when it is not a positive whole number. */
export function idParam(raw: string): number | null {
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** Runs a route's work; InputError becomes its message and status, anything else a 500 with a log line. */
export async function handle(work: () => Promise<Response> | Response): Promise<Response> {
  try {
    return await work();
  } catch (e) {
    if (e instanceof InputError) return fail(e.message, e.status);
    console.error(e);
    return fail("Something went wrong. Try again, and check the console's log if it keeps happening.", 500);
  }
}
