// Agents: list and create.
import { agentInput, createAgent, listAgents } from "@/lib/server/agents";
import { body, handle, requireUser } from "@/lib/server/http";

export const runtime = "nodejs";

export function GET(req: Request) {
  const me = requireUser(req, "agents.read");
  if (me instanceof Response) return me;
  return Response.json({ agents: listAgents() });
}

export function POST(req: Request) {
  return handle(async () => {
    const me = requireUser(req, "agents.write");
    if (me instanceof Response) return me;
    return Response.json(createAgent(agentInput(await body(req))), { status: 201 });
  });
}
