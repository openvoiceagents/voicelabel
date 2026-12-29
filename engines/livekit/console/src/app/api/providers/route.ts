// Settings > Providers: which service keys are set (never their values), and setting them.
import { SECRET_NAMES } from "@/lib/providers";
import { InputError } from "@/lib/server/errors";
import { body, handle, requireUser } from "@/lib/server/http";
import { secretNames, setSecret } from "@/lib/server/secrets";

export const runtime = "nodejs";

export function GET(req: Request) {
  const me = requireUser(req, "settings.read");
  if (me instanceof Response) return me;
  const set = new Set(secretNames());
  return Response.json({ set: SECRET_NAMES.filter((n) => set.has(n)) });
}

/** {NAME: value}: a value saves it, "" removes it, a name left out is kept. */
export function PUT(req: Request) {
  return handle(async () => {
    const me = requireUser(req, "settings.write");
    if (me instanceof Response) return me;
    const b = await body(req);
    for (const [name, value] of Object.entries(b)) {
      if (!SECRET_NAMES.includes(name)) throw new InputError(`Unknown setting: ${name}`);
      if (typeof value !== "string" || value.length > 4000) throw new InputError(`Check the value for ${name}.`);
      if (name.endsWith("_URL") && value && !/^https?:\/\/[^\s]+$/.test(value)) throw new InputError("The server address starts with http:// or https://.");
    }
    for (const [name, value] of Object.entries(b)) setSecret(name, (value as string).trim());
    return new Response(null, { status: 204 });
  });
}
