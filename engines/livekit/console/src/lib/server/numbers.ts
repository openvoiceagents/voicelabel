// Phone numbers. Each one is an inbound SIP trunk on the LiveKit server (the number, and
// which carrier may send its calls) and, when an agent is chosen, a dispatch rule that
// puts each call in its own room and sends the agent there.
import { RoomAgentDispatch, RoomConfiguration } from "livekit-server-sdk";

import { getAgent } from "./agents";
import { db } from "./db";
import { InputError } from "./errors";
import { AGENT_WORKER, sip } from "./livekit";

export type PhoneNumber = { id: number; number: string; label: string; agent_id: number | null; agent_name: string | null; created_at: string };
export type NumberInput = { number: string; label: string; agentId: number | null; allowedAddresses: string[]; authUsername: string; authPassword: string };

export const listNumbers = () =>
  db().prepare("SELECT n.id, n.number, n.label, n.agent_id, a.name agent_name, n.created_at FROM phone_numbers n LEFT JOIN agents a ON a.id = n.agent_id ORDER BY n.number").all() as PhoneNumber[];

type Row = { id: number; number: string; trunk_id: string; rule_id: string };
const row = (id: number) => (db().prepare("SELECT id, number, trunk_id, rule_id FROM phone_numbers WHERE id = ?").get(id) as Row | undefined) ?? null;

/** E.164: a plus and 8 to 15 digits. */
export function cleanNumber(raw: unknown): string {
  const n = typeof raw === "string" ? raw.replace(/[\s().-]/g, "") : "";
  if (!/^\+[1-9]\d{7,14}$/.test(n)) throw new InputError("Enter the number in international form, like +14155550123.");
  return n;
}

/** An agent id from the form, or null for none; an unknown id is refused. */
export function agentChoice(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || !getAgent(id)) throw new InputError("Choose an agent from the list.");
  return id;
}

async function makeRule(number: string, trunkId: string, agentId: number): Promise<string> {
  const rule = await sip().createSipDispatchRule(
    { type: "individual", roomPrefix: "call-" },
    {
      name: `${number} to agent ${agentId}`,
      trunkIds: [trunkId],
      attributes: { "rb.agent_id": String(agentId) },
      roomConfig: new RoomConfiguration({ agents: [new RoomAgentDispatch({ agentName: AGENT_WORKER, metadata: JSON.stringify({ agent_id: agentId }) })] }),
    },
  );
  return rule.sipDispatchRuleId;
}

export async function addNumber(n: NumberInput): Promise<number> {
  if (db().prepare("SELECT 1 FROM phone_numbers WHERE number = ?").get(n.number)) throw new InputError("That number is already added.", 409);
  const trunk = await sip().createSipInboundTrunk(n.label || n.number, [n.number], {
    allowedAddresses: n.allowedAddresses.length ? n.allowedAddresses : undefined,
    authUsername: n.authUsername || undefined,
    authPassword: n.authPassword || undefined,
  });
  const ruleId = n.agentId ? await makeRule(n.number, trunk.sipTrunkId, n.agentId) : "";
  const r = db().prepare("INSERT INTO phone_numbers (number, label, agent_id, trunk_id, rule_id) VALUES (?, ?, ?, ?, ?)").run(n.number, n.label, n.agentId, trunk.sipTrunkId, ruleId);
  return Number(r.lastInsertRowid);
}

/** Points the number at another agent, or at none (calls are then not answered). */
export async function setNumberAgent(id: number, agentId: number | null): Promise<boolean> {
  const r = row(id);
  if (!r) return false;
  if (r.rule_id) await sip().deleteSipDispatchRule(r.rule_id).catch(() => null);
  const ruleId = agentId ? await makeRule(r.number, r.trunk_id, agentId) : "";
  db().prepare("UPDATE phone_numbers SET agent_id = ?, rule_id = ? WHERE id = ?").run(agentId, ruleId, id);
  return true;
}

export async function removeNumber(id: number): Promise<boolean> {
  const r = row(id);
  if (!r) return false;
  if (r.rule_id) await sip().deleteSipDispatchRule(r.rule_id).catch(() => null);
  if (r.trunk_id) await sip().deleteSipTrunk(r.trunk_id).catch(() => null);
  db().prepare("DELETE FROM phone_numbers WHERE id = ?").run(id);
  return true;
}
