// Provider keys, encrypted at rest with AES-256-GCM under CONSOLE_SECRET_KEY (from .env,
// written by the prepare hook). A copied database file alone does not reveal them.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

import { db } from "./db";

function key(): Buffer {
  const k = process.env.CONSOLE_SECRET_KEY ?? "";
  if (k.length < 32) throw new Error("CONSOLE_SECRET_KEY is missing; re-run the installer.");
  return createHash("sha256").update(k).digest();
}

function seal(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString("base64")).join(".");
}

function open(sealed: string): string {
  const [iv, tag, data] = sealed.split(".").map((p) => Buffer.from(p, "base64"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(data), d.final()]).toString("utf8");
}

/** An empty value removes the secret. */
export function setSecret(name: string, value: string): void {
  if (!value) db().prepare("DELETE FROM secrets WHERE name = ?").run(name);
  else db().prepare("INSERT INTO secrets (name, value) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET value = excluded.value, updated_at = datetime('now')").run(name, seal(value));
}

export function getSecret(name: string): string | null {
  const row = db().prepare("SELECT value FROM secrets WHERE name = ?").get(name) as { value: string } | undefined;
  return row ? open(row.value) : null;
}

/** Which secrets are set, without their values. */
export function secretNames(): string[] {
  return (db().prepare("SELECT name FROM secrets").all() as { name: string }[]).map((r) => r.name);
}
