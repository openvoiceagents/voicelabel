import { readFileSync } from "node:fs";
import path from "node:path";

import { brandDir, loadBrand } from "@/rb/brand.server";
import { escapeXml, readableOn } from "@/rb/color";
import { imageType } from "@/rb/image";

export const dynamic = "force-dynamic";

const ASSETS = new Set(["logo", "logo-dark", "mark", "favicon"]);

function readUpload(name: string): Buffer | null {
  try {
    return readFileSync(path.join(brandDir(), name));
  } catch {
    return null;
  }
}

function generated(asset: string): string {
  const b = loadBrand();
  const name = escapeXml(b.name);
  const initial = escapeXml(Array.from(b.name.trim())[0]?.toUpperCase() ?? "V");
  const fg = readableOn(b.primary_color);
  if (asset === "mark" || asset === "favicon") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${b.primary_color}"/><text x="32" y="43" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="34" font-weight="700" fill="${fg}">${initial}</text></svg>`;
  }
  const text = asset === "logo-dark" ? "#fafafa" : "#0a0a0a";
  const width = 64 + Math.max(4, b.name.length) * 22;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 64" height="64"><rect x="0" y="6" width="52" height="52" rx="12" fill="${b.primary_color}"/><text x="26" y="44" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="30" font-weight="700" fill="${fg}">${initial}</text><text x="64" y="44" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="34" font-weight="700" fill="${text}">${name}</text></svg>`;
}

export async function GET(_req: Request, ctx: { params: Promise<{ asset: string }> }) {
  const { asset } = await ctx.params;
  if (asset === "custom.css") {
    // The admin's own stylesheet (Settings > Branding > Custom CSS).
    const css = readUpload("custom.css");
    return new Response(css ? new Uint8Array(css) : "", {
      headers: { "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" },
    });
  }
  if (!ASSETS.has(asset)) return new Response("Not found", { status: 404 });

  // Fallback order: logo-dark -> logo; favicon -> mark; mark -> generated.
  const candidates = asset === "logo-dark" ? ["logo-dark", "logo"] : asset === "favicon" ? ["favicon", "mark"] : [asset];
  for (const c of candidates) {
    const buf = readUpload(c);
    if (buf) {
      const type = imageType(buf) ?? "application/octet-stream";
      if (type === "application/octet-stream") continue;
      return new Response(new Uint8Array(buf), {
        headers: {
          "Content-Type": type,
          "Cache-Control": "public, max-age=300",
          "X-Content-Type-Options": "nosniff",
          ...(type === "image/svg+xml" ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'" } : {}),
        },
      });
    }
  }
  return new Response(generated(asset), {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=60", "X-Content-Type-Options": "nosniff" },
  });
}
