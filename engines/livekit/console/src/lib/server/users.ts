// Accounts. The console is one workspace: every account is a member of it, with a role.
import type { Role } from "../roles";
import { db } from "./db";
import { InputError } from "./errors";
import { hashPassword } from "./password";

export type User = { id: number; email: string; role: Role; created_at: string };
type Row = User & { password_hash: string };

const COLUMNS = "id, email, role, created_at";

export const countUsers = () => Number((db().prepare("SELECT count(*) n FROM users").get() as { n: number }).n);
export const getUser = (id: number) => (db().prepare(`SELECT ${COLUMNS} FROM users WHERE id = ?`).get(id) as User | undefined) ?? null;
export const listUsers = () => db().prepare(`SELECT ${COLUMNS} FROM users ORDER BY id`).all() as User[];

/** The account with this email, including its password hash, for signing in. */
export function findForLogin(email: string): Row | null {
  return (db().prepare("SELECT * FROM users WHERE email = ?").get(email.trim()) as Row | undefined) ?? null;
}

export async function createUser(email: string, password: string, role: Role): Promise<User> {
  const hash = await hashPassword(password);
  try {
    const r = db().prepare("INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)").run(email.trim().toLowerCase(), hash, role);
    return getUser(Number(r.lastInsertRowid))!;
  } catch (e) {
    if (String(e).includes("UNIQUE")) throw new InputError("This person is already a member.", 409);
    throw e;
  }
}

export async function setPassword(id: number, password: string): Promise<void> {
  db().prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(await hashPassword(password), id);
  // Other devices sign in again with the new password.
  db().prepare("DELETE FROM sessions WHERE user_id = ?").run(id);
}

const owners = () => Number((db().prepare("SELECT count(*) n FROM users WHERE role = 'owner'").get() as { n: number }).n);

/** Changes a role; the last owner keeps theirs. */
export function setRole(id: number, role: Role): void {
  const user = getUser(id);
  if (!user) throw new InputError("Member not found", 404);
  if (user.role === "owner" && role !== "owner" && owners() <= 1) throw new InputError("A workspace needs at least one owner. Make someone else an owner first.", 409);
  db().prepare("UPDATE users SET role = ? WHERE id = ?").run(role, id);
}

/** Removes an account and its sessions; the last owner stays. */
export function removeUser(id: number): void {
  const user = getUser(id);
  if (!user) throw new InputError("Member not found", 404);
  if (user.role === "owner" && owners() <= 1) throw new InputError("A workspace needs at least one owner. Make someone else an owner first.", 409);
  db().prepare("DELETE FROM users WHERE id = ?").run(id);
}
