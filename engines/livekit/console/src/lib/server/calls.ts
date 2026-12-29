// Call history. Rows start from LiveKit's room events (api/livekit/webhook) and the
// agent program adds the transcript when a call ends.
import { db } from "./db";

export type Turn = { role: "agent" | "caller"; text: string; at?: string };
export type Call = { id: number; room: string; agent_id: number | null; agent_name: string | null; direction: string; caller: string; callee: string; status: string; started_at: string; ended_at: string | null };

const SELECT = "SELECT c.id, c.room, c.agent_id, a.name agent_name, c.direction, c.caller, c.callee, c.status, c.started_at, c.ended_at FROM calls c LEFT JOIN agents a ON a.id = c.agent_id";

export const listCalls = (limit = 200) => db().prepare(`${SELECT} ORDER BY c.started_at DESC, c.id DESC LIMIT ?`).all(limit) as Call[];

export function getCall(id: number): (Call & { transcript: Turn[] }) | null {
  const row = db().prepare(`${SELECT.replace("c.ended_at", "c.ended_at, c.transcript")} WHERE c.id = ?`).get(id) as (Call & { transcript: string }) | undefined;
  if (!row) return null;
  let transcript: Turn[] = [];
  try {
    transcript = JSON.parse(row.transcript);
  } catch {}
  return { ...row, transcript };
}

/** A call's room opened. Safe to repeat: LiveKit may send an event twice. */
export function callStarted(c: { room: string; agentId?: number | null; direction?: string; caller?: string; callee?: string }): void {
  db()
    .prepare("INSERT INTO calls (room, agent_id, direction, caller, callee) VALUES (?, ?, ?, ?, ?) ON CONFLICT(room) DO NOTHING")
    .run(c.room, c.agentId ?? null, c.direction ?? "inbound", c.caller ?? "", c.callee ?? "");
}

export function saveTranscript(room: string, turns: Turn[]): void {
  db().prepare("UPDATE calls SET transcript = ? WHERE room = ?").run(JSON.stringify(turns), room);
}

export function callEnded(room: string): void {
  db().prepare("UPDATE calls SET status = 'ended', ended_at = COALESCE(ended_at, datetime('now')) WHERE room = ?").run(room);
}
