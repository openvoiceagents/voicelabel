// Phone numbers: list and add.
import { InputError } from "@/lib/server/errors";
import { body, handle, requireUser } from "@/lib/server/http";
import { addNumber, agentChoice, cleanNumber, listNumbers } from "@/lib/server/numbers";

export const runtime = "nodejs";

export function GET(req: Request) {
  const me = requireUser(req, "numbers.read");
  if (me instanceof Response) return me;
  return Response.json({ numbers: listNumbers(), sip_host: process.env.RB_HOST ?? "" });
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function POST(req: Request) {
  return handle(async () => {
    const me = requireUser(req, "numbers.write");
    if (me instanceof Response) return me;
    const b = await body(req);
    const allowed = text(b.allowed_addresses, 1000).split(/[\s,]+/).filter(Boolean);
    if (allowed.some((a) => !/^[0-9a-f.:]+(\/\d{1,3})?$/i.test(a))) throw new InputError("Allowed addresses are IP addresses or ranges, like 203.0.113.0/24.");
    const user = text(b.auth_username, 120);
    const pass = text(b.auth_password, 200);
    // The SIP port is public: without one of these, anyone could place calls that spend the owner's service credit.
    if (!allowed.length && !(user && pass)) throw new InputError("Add your carrier's addresses, or a username and password, so only your carrier's calls are accepted.");
    const id = await addNumber({
      number: cleanNumber(b.number),
      label: text(b.label, 80),
      agentId: agentChoice(b.agent_id),
      allowedAddresses: allowed,
      authUsername: user,
      authPassword: pass,
    });
    return Response.json({ id }, { status: 201 });
  });
}
