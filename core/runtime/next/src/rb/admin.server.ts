import { readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

import { brandDir } from "./brand.server";
import { ENGINE } from "./engine.config";

// Who may change the installation-wide brand.
// brand-admins.json (written by the setup wizard) lists user ids. Until it exists,
// the first workspace owner who saves the brand is recorded as its admin.

type Admins = { user_ids: number[] };

function adminsFile() {
  return path.join(brandDir(), "brand-admins.json");
}

function readAdmins(): Admins | null {
  try {
    const raw = JSON.parse(readFileSync(adminsFile(), "utf8"));
    return Array.isArray(raw.user_ids) ? { user_ids: raw.user_ids.filter((n: unknown) => Number.isInteger(n)) } : null;
  } catch {
    return null;
  }
}

export function writeAtomic(file: string, data: string | Uint8Array) {
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`;
  writeFileSync(tmp, data, { mode: 0o644 });
  renameSync(tmp, file);
}

function bearer(req: Request): string | null {
  const h = req.headers.get("authorization");
  if (h?.toLowerCase().startsWith("bearer ")) return h.slice(7).trim() || null;
  const cookie = req.headers.get("cookie") ?? "";
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${ENGINE.authCookie}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}

type AdminCheck = { ok: true; userId: number } | { ok: false; status: number; message: string };
type Access = { user_id?: number; permissions?: string[] };

/** Who the caller is, according to the engine's backend: null when not signed in, "down" when it cannot be reached. */
async function fetchAccess(req: Request): Promise<Access | null | "down"> {
  const token = bearer(req);
  if (!token) return null;
  try {
    const res = await fetch(`${ENGINE.backendUrl().replace(/\/+$/, "")}${ENGINE.accessPath}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (res.status === 401 || res.status === 403) return null;
    if (!res.ok) return "down";
    return (await res.json()) as Access;
  } catch {
    return "down";
  }
}

/** Checks the caller against the brand admin list; the first workspace owner to try becomes the admin. */
export async function requireBrandAdmin(req: Request): Promise<AdminCheck> {
  const access = await fetchAccess(req);
  if (access === "down") return { ok: false, status: 502, message: "Could not verify your account. Try again." };
  const userId = access?.user_id;
  if (!access || !Number.isInteger(userId)) return { ok: false, status: 401, message: "Sign in to change branding." };

  const admins = readAdmins();
  if (admins) {
    return admins.user_ids.includes(userId!)
      ? { ok: true, userId: userId! }
      : { ok: false, status: 403, message: "Only the platform admin can change branding." };
  }
  if (!(access.permissions ?? []).includes(ENGINE.ownerPermission)) {
    return { ok: false, status: 403, message: "Only a workspace owner can set up branding." };
  }
  writeAtomic(adminsFile(), JSON.stringify({ user_ids: [userId] }, null, 2));
  return { ok: true, userId: userId! };
}

/** Whether the caller can edit, without recording anyone. */
export async function canEditBrand(req: Request): Promise<boolean> {
  const access = await fetchAccess(req);
  if (!access || access === "down") return false;
  const admins = readAdmins();
  if (admins) return admins.user_ids.includes(access.user_id as number);
  return (access.permissions ?? []).includes(ENGINE.ownerPermission);
}
