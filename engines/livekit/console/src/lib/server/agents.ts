// Agents: what each one says and which services it uses. The agent program reads an
// agent's row when a call for it starts.
import { type Kind, parseChoice } from "../providers";
import { db } from "./db";
import { InputError } from "./errors";

export type Agent = { id: number; name: string; instructions: string; greeting: string; language: string; llm: string; stt: string; tts: string; voice: string; created_at: string; updated_at: string };
export type AgentInput = Pick<Agent, "name" | "instructions" | "greeting" | "language" | "llm" | "stt" | "tts" | "voice">;

const FIELDS = ["name", "instructions", "greeting", "language", "llm", "stt", "tts", "voice"] as const;
const LIMITS: Record<(typeof FIELDS)[number], number> = { name: 80, instructions: 20000, greeting: 500, language: 16, llm: 120, stt: 120, tts: 120, voice: 120 };

export const listAgents = () => db().prepare("SELECT * FROM agents ORDER BY name COLLATE NOCASE").all() as Agent[];
export const getAgent = (id: number) => (db().prepare("SELECT * FROM agents WHERE id = ?").get(id) as Agent | undefined) ?? null;

/** Checks and trims what the form sent; throws InputError (400) with a message for the person. */
export function agentInput(raw: Record<string, unknown>): AgentInput {
  const out = {} as AgentInput;
  for (const f of FIELDS) {
    const v = typeof raw[f] === "string" ? (raw[f] as string).trim() : "";
    if (v.length > LIMITS[f]) throw new InputError(`Keep the ${f} under ${LIMITS[f]} characters.`, 400);
    out[f] = v;
  }
  if (!out.name) throw new InputError("Give the agent a name.", 400);
  for (const kind of ["llm", "stt", "tts"] as Kind[]) {
    if (!parseChoice(kind, out[kind])) throw new InputError(`Choose a service and model for ${kind === "llm" ? "the language model" : kind === "stt" ? "speech to text" : "text to speech"}.`, 400);
  }
  out.language ||= "en";
  return out;
}

export function createAgent(a: AgentInput): Agent {
  const r = db().prepare(`INSERT INTO agents (${FIELDS.join(", ")}) VALUES (${FIELDS.map(() => "?").join(", ")})`).run(...FIELDS.map((f) => a[f]));
  return getAgent(Number(r.lastInsertRowid))!;
}

export function updateAgent(id: number, a: AgentInput): Agent | null {
  db().prepare(`UPDATE agents SET ${FIELDS.map((f) => `${f} = ?`).join(", ")}, updated_at = datetime('now') WHERE id = ?`).run(...FIELDS.map((f) => a[f]), id);
  return getAgent(id);
}

/** Refused while phone numbers still send calls to the agent. */
export function deleteAgent(id: number): void {
  const used = db().prepare("SELECT number FROM phone_numbers WHERE agent_id = ?").all(id) as { number: string }[];
  if (used.length) throw new InputError(`Choose another agent for ${used.map((u) => u.number).join(", ")} first.`, 409);
  db().prepare("DELETE FROM agents WHERE id = ?").run(id);
}
