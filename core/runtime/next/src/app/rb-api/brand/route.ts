import { mkdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";

import { canEditBrand, requireBrandAdmin, writeAtomic } from "@/rb/admin.server";
import { LOOKS } from "@/rb/brand";
import { brandDir, forgetBrand, loadBrand } from "@/rb/brand.server";
import { imageType } from "@/rb/image";
import { brandProblem } from "@/rb/schema";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BYTES = 1024 * 1024;
const FILES = ["logo", "logo-dark", "favicon"] as const;
const MAX_CSS = 100 * 1024;

function bad(message: string, status = 400) {
  return Response.json({ detail: message }, { status });
}

export async function GET(req: Request) {
  const b = loadBrand();
  const canEdit = await canEditBrand(req);
  // The admin also gets the custom stylesheet to edit it.
  let custom_css = "";
  if (canEdit && b.has_custom_css) custom_css = readFileSync(path.join(brandDir(), "custom.css"), "utf8");
  return Response.json({ ...b, can_edit: canEdit, custom_css });
}

export async function PUT(req: Request) {
  const auth = await requireBrandAdmin(req);
  if (!auth.ok) return bad(auth.message, auth.status);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return bad("Send the brand as multipart form data.");
  }
  const text = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v.trim() : "";
  };

  // The record exactly as it will be stored; core/brand/schema.json decides what is valid.
  const record: Record<string, unknown> = { name: text("name"), primary_color: text("primary_color"), look: text("look") || LOOKS[0] };
  for (const k of ["tagline", "support_email", "website_url", "docs_url", "terms_url", "privacy_url", "widget_global"]) {
    if (text(k)) record[k] = text(k);
  }
  record.highlights = text("highlights").split("\n").map((h) => h.trim()).filter(Boolean);
  if (text("theme")) {
    try {
      record.theme = JSON.parse(text("theme"));
    } catch {
      return bad("The theme could not be read.");
    }
  }
  // Page settings are saved on their own page (rb-api/brand/nav); keep them.
  const nav = loadBrand().nav;
  if (nav) record.nav = nav;
  const problem = brandProblem(record);
  if (problem) return bad(problem);
  if (!(LOOKS as string[]).includes(record.look as string)) return bad("Pick one of the looks.");
  const css = form.get("custom_css");
  if (typeof css === "string" && Buffer.byteLength(css) > MAX_CSS) return bad("Custom CSS is larger than 100 KB.");

  const dir = brandDir();
  mkdirSync(dir, { recursive: true });
  for (const key of FILES) {
    if (text(`remove_${key}`) === "1") rmSync(path.join(dir, key), { force: true });
    const f = form.get(key);
    if (f && typeof f !== "string" && f.size > 0) {
      if (f.size > MAX_BYTES) return bad(`${key} is larger than 1 MB.`);
      const buf = Buffer.from(await f.arrayBuffer());
      if (!imageType(buf)) return bad(`${key} must be a PNG, JPEG, WebP, SVG or ICO image.`);
      writeAtomic(path.join(dir, key), buf);
    }
  }
  if (typeof css === "string") {
    if (css.trim()) writeAtomic(path.join(dir, "custom.css"), Buffer.from(css));
    else rmSync(path.join(dir, "custom.css"), { force: true });
  }
  writeAtomic(path.join(dir, "brand.json"), JSON.stringify(record, null, 2));
  forgetBrand();
  return Response.json({ ok: true });
}
