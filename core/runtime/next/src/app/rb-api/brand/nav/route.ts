// Saves the owner's page settings (brand.nav) without touching the rest of the brand,
// so Settings > Pages and Settings > Branding can each save on their own.
import { readFileSync } from "node:fs";
import path from "node:path";

import { requireBrandAdmin, writeAtomic } from "@/rb/admin.server";
import { brandDir, forgetBrand } from "@/rb/brand.server";
import { brandProblem, cleanBrand } from "@/rb/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function bad(message: string, status = 400) {
  return Response.json({ detail: message }, { status });
}

export async function PUT(req: Request) {
  const auth = await requireBrandAdmin(req);
  if (!auth.ok) return bad(auth.message, auth.status);

  let body: { nav?: unknown };
  try {
    body = await req.json();
  } catch {
    return bad("Send the page settings as JSON.");
  }
  const file = path.join(brandDir(), "brand.json");
  let stored: Record<string, unknown>;
  try {
    stored = cleanBrand(JSON.parse(readFileSync(file, "utf8")));
  } catch {
    return bad("Save the branding first.", 409);
  }
  const record = { ...stored, nav: body.nav ?? {} };
  const problem = brandProblem(record);
  if (problem) return bad(problem);
  writeAtomic(file, JSON.stringify(record, null, 2));
  forgetBrand();
  return Response.json({ ok: true, nav: record.nav });
}
