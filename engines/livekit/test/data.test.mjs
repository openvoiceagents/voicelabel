// Unit tests for the console's data rules: agent input, provider keys encrypted at rest,
// API keys, call records, and refusing to delete an agent a phone number still uses.
// Uses a fresh SQLite file in a temporary folder; nothing talks to a LiveKit server.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const lib = path.join(path.dirname(fileURLToPath(import.meta.url)), "../console/src/lib");
process.env.CONSOLE_DATA_DIR = mkdtempSync(path.join(tmpdir(), "rb-console-data-"));
process.env.CONSOLE_SECRET_KEY = "k".repeat(64);

const { db } = await import(path.join(lib, "server/db.ts"));
const agents = await import(path.join(lib, "server/agents.ts"));
const secrets = await import(path.join(lib, "server/secrets.ts"));
const apiKeys = await import(path.join(lib, "server/apiKeys.ts"));
const calls = await import(path.join(lib, "server/calls.ts"));
const users = await import(path.join(lib, "server/users.ts"));
const { parseChoice, SECRET_NAMES } = await import(path.join(lib, "providers.ts"));

const good = { name: " Front desk ", instructions: "Be brief.", greeting: "Hi", language: "", llm: "openai/gpt-4.1-mini", stt: "deepgram/nova-3", tts: "openai/gpt-4o-mini-tts", voice: "alloy" };

test("agent input: trimmed, defaults filled, services checked", () => {
  const a = agents.agentInput(good);
  assert.equal(a.name, "Front desk");
  assert.equal(a.language, "en");
  assert.throws(() => agents.agentInput({ ...good, name: "  " }), /name/);
  assert.throws(() => agents.agentInput({ ...good, llm: "nobody/model" }), /language model/);
  assert.throws(() => agents.agentInput({ ...good, tts: "openai/" }), /text to speech/);
  assert.throws(() => agents.agentInput({ ...good, greeting: "x".repeat(501) }), /under 500/);
  assert.deepEqual(parseChoice("llm", "custom/my-model").model, "my-model");
});

test("agents: create, update, and no delete while a number uses one", () => {
  const a = agents.createAgent(agents.agentInput(good));
  assert.equal(agents.updateAgent(a.id, agents.agentInput({ ...good, name: "Sales" })).name, "Sales");
  db().prepare("INSERT INTO phone_numbers (number, agent_id) VALUES (?, ?)").run("+14155550123", a.id);
  assert.throws(() => agents.deleteAgent(a.id), /\+14155550123/);
  db().prepare("DELETE FROM phone_numbers").run();
  agents.deleteAgent(a.id);
  assert.equal(agents.getAgent(a.id), null);
});

test("provider keys: encrypted at rest, removed with an empty value", () => {
  assert.ok(SECRET_NAMES.includes("OPENAI_API_KEY") && SECRET_NAMES.includes("CUSTOM_LLM_BASE_URL"));
  secrets.setSecret("OPENAI_API_KEY", "sk-test-value");
  const stored = db().prepare("SELECT value FROM secrets WHERE name = 'OPENAI_API_KEY'").get().value;
  assert.ok(!stored.includes("sk-test-value"));
  assert.equal(secrets.getSecret("OPENAI_API_KEY"), "sk-test-value");
  assert.deepEqual(secrets.secretNames(), ["OPENAI_API_KEY"]);
  secrets.setSecret("OPENAI_API_KEY", "");
  assert.equal(secrets.getSecret("OPENAI_API_KEY"), null);
});

test("API keys: shown once, stored hashed, act as their maker, revocable", async () => {
  const u = await users.createUser("dev@example.com", "a long password", "editor");
  const { id, key } = apiKeys.createApiKey("CRM sync", u.id);
  assert.match(key, /^rbk_/);
  assert.equal(db().prepare("SELECT count(*) n FROM api_keys WHERE key_hash = ?").get(key).n, 0);
  assert.equal(apiKeys.userForApiKey(key).email, "dev@example.com");
  assert.ok(apiKeys.listApiKeys()[0].last_used_at);
  assert.equal(apiKeys.userForApiKey("rbk_wrong"), null);
  assert.equal(apiKeys.userForApiKey("not-a-key"), null);
  apiKeys.deleteApiKey(id);
  assert.equal(apiKeys.userForApiKey(key), null);
});

test("calls: a repeated start event keeps one record; the end is recorded once", () => {
  calls.callStarted({ room: "call-1", caller: "+15550001", callee: "+15550002" });
  calls.callStarted({ room: "call-1", caller: "+19999999" });
  const [c] = calls.listCalls();
  assert.equal(c.caller, "+15550001");
  assert.equal(c.status, "active");
  calls.callEnded("call-1");
  const ended = calls.getCall(c.id);
  assert.equal(ended.status, "ended");
  assert.ok(ended.ended_at);
  assert.deepEqual(ended.transcript, []);
});
