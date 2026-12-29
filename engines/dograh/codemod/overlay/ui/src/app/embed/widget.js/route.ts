import { readFileSync } from "node:fs";
import path from "node:path";

import { loadBrand } from "@/rb/brand.server";

export const dynamic = "force-dynamic";

// Serves the embed widget with the brand's JavaScript global name injected.
// Source: public/embed/vw-widget.src.js, produced by the codemod from upstream's widget.
let source: string | null = null;

export async function GET() {
  if (source === null) source = readFileSync(path.join(process.cwd(), "public/embed/vw-widget.src.js"), "utf8");
  const global = loadBrand().widget_global || "VoiceAgentWidget";
  const body = source.split("__RB_WIDGET_GLOBAL__").join(JSON.stringify(global));
  return new Response(body, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
