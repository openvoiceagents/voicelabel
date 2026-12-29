// Unit tests for the console's accounts: password hashing, roles, and the account rules
// (one owner always stays). Uses a fresh SQLite file in a temporary folder.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const lib = path.join(path.dirname(fileURLToPath(import.meta.url)), "../console/src/lib");
process.env.CONSOLE_DATA_DIR = mkdtempSync(path.join(tmpdir(), "rb-console-"));

const { hashPassword, passwordProblem, verifyPassword } = await import(path.join(lib, "server/password.ts"));
const { canGrant, ROLE_PERMISSIONS, roleOfUser } = await import(path.join(lib, "roles.ts"));
const users = await import(path.join(lib, "server/users.ts"));

test("passwords hash with a fresh salt and verify", async () => {
  const a = await hashPassword("correct horse");
  const b = await hashPassword("correct horse");
  assert.notEqual(a, b);
  assert.ok(await verifyPassword("correct horse", a));
  assert.equal(await verifyPassword("wrong horse", a), false);
  assert.equal(await verifyPassword("anything", "not-a-hash"), false);
  assert.match(passwordProblem("short"), /at least 8/);
  assert.equal(passwordProblem("long enough"), null);
});

test("roles: owners grant everything, nobody grants above their own", () => {
  assert.ok(ROLE_PERMISSIONS.owner.includes("org.ownership"));
  assert.ok(!ROLE_PERMISSIONS.admin.includes("org.ownership"));
  assert.ok(canGrant("owner", "owner"));
  assert.ok(canGrant("admin", "editor"));
  assert.equal(canGrant("admin", "owner"), false);
  assert.equal(canGrant("viewer", "analyst"), false);
  assert.equal(roleOfUser({ role: "boss" }), "viewer");
});

test("accounts: one email once, the last owner stays", async () => {
  const owner = await users.createUser("Owner@Example.com", "first password", "owner");
  assert.equal(owner.email, "owner@example.com");
  assert.equal(users.findForLogin("OWNER@example.com").id, owner.id);
  await assert.rejects(users.createUser("owner@example.com", "other password", "viewer"), /already a member/);

  assert.throws(() => users.setRole(owner.id, "admin"), /at least one owner/);
  assert.throws(() => users.removeUser(owner.id), /at least one owner/);
  const second = await users.createUser("two@example.com", "second password", "viewer");
  users.setRole(second.id, "owner");
  users.setRole(owner.id, "admin");
  assert.equal(users.getUser(owner.id).role, "admin");
  users.removeUser(owner.id);
  assert.equal(users.getUser(owner.id), null);
  assert.equal(users.countUsers(), 1);
});
