// The agent program's pass to the console's worker API: AGENT_TOKEN from .env, sent as
// "Authorization: Bearer". Only the agent program on the platform's network has it.
import { timingSafeEqual } from "node:crypto";

import { fail } from "./http";

export function requireWorker(req: Request): Response | null {
  const want = Buffer.from(process.env.AGENT_TOKEN ?? "");
  const got = Buffer.from((req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, ""));
  if (want.length < 32 || got.length !== want.length || !timingSafeEqual(got, want)) return fail("Not allowed.", 401);
  return null;
}
