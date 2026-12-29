// Roles and what each may do. The names match the other engines' so shared screens
// (Team, the brand admin check) read them the same way.
export const ROLES = ["owner", "admin", "editor", "analyst", "viewer"] as const;
export type Role = (typeof ROLES)[number];

const VIEWER = ["agents.read", "calls.read", "settings.read", "members.read"];
const ANALYST = [...VIEWER, "calls.content.read"];
const EDITOR = [...ANALYST, "agents.write", "calls.create", "numbers.read"];
const ADMIN = [...EDITOR, "members.manage", "numbers.write", "api_keys.manage", "settings.write", "org.manage"];
const OWNER = [...ADMIN, "org.ownership"];

export const ROLE_PERMISSIONS: Record<Role, readonly string[]> = { owner: OWNER, admin: ADMIN, editor: EDITOR, analyst: ANALYST, viewer: VIEWER };

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  owner: "Full access, including transferring ownership.",
  admin: "Full access: members, phone numbers, keys and settings.",
  editor: "Build and test agents; read calls and transcripts.",
  analyst: "Read-only, including transcripts and recordings.",
  viewer: "Read-only; cannot open transcripts or recordings.",
};

export const isRole = (v: unknown): v is Role => typeof v === "string" && (ROLES as readonly string[]).includes(v);

/** Nobody may hand out, or act on, a role holding a permission they lack. */
export function canGrant(actor: Role, target: Role): boolean {
  const mine = new Set(ROLE_PERMISSIONS[actor]);
  return ROLE_PERMISSIONS[target].every((p) => mine.has(p));
}

/** A stored role; an unknown one counts as the least privileged. */
export const roleOfUser = (u: { role: string }): Role => (isRole(u.role) ? u.role : "viewer");
