// Roles as the Team screens show them. Every engine uses the same five role names.
export type RoleOption = { role: string; description?: string; assignable: boolean };

const LABELS: Record<string, string> = { owner: "Owner", admin: "Admin", editor: "Editor", analyst: "Analyst", viewer: "Viewer" };

export const roleLabel = (role: string): string => (Object.hasOwn(LABELS, role) ? LABELS[role] : role);

/** A random starting password the admin can pass on; 16 characters from an unambiguous set. */
export function makePassword(): string {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}
