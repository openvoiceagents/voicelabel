import { readFileSync, statSync } from "node:fs";
import path from "node:path";

import { type Brand, DEFAULT_BRAND, normalizeLook } from "./brand";
import { cleanBrand } from "./schema";

const BRAND_DIR = process.env.RB_BRAND_DIR || "/data/brand";
const TTL_MS = 3000;

// On globalThis: Next.js may load this module more than once in one server, and a
// save in one copy must clear the cache every copy reads.
const store = globalThis as { __RB_BRAND_CACHE__?: { at: number; brand: Brand } | null };

export function brandDir(): string {
  return BRAND_DIR;
}

function exists(file: string): boolean {
  try {
    return statSync(path.join(BRAND_DIR, file)).isFile();
  } catch {
    return false;
  }
}

function read(): Brand {
  let raw: unknown = {};
  let version = "0";
  try {
    const file = path.join(BRAND_DIR, "brand.json");
    raw = JSON.parse(readFileSync(file, "utf8"));
    version = String(Math.floor(statSync(file).mtimeMs));
  } catch {
    // No brand yet (first run) or unreadable: neutral default.
  }
  // Fields that fail the schema fall back to the default, one by one.
  const b = cleanBrand(raw) as Partial<Brand>;
  const name = b.name?.trim() || DEFAULT_BRAND.name;
  return {
    ...DEFAULT_BRAND,
    ...b,
    name,
    tagline: b.tagline?.trim() || DEFAULT_BRAND.tagline,
    look: normalizeLook(b.look),
    has_logo: exists("logo"),
    has_logo_dark: exists("logo-dark"),
    has_favicon: exists("favicon"),
    has_custom_css: exists("custom.css"),
    version,
  };
}

/** Loads the brand (cached briefly) and publishes it for brand.ts on the server. */
export function loadBrand(): Brand {
  const now = Date.now();
  let cached = store.__RB_BRAND_CACHE__;
  if (!cached || now - cached.at > TTL_MS) cached = store.__RB_BRAND_CACHE__ = { at: now, brand: read() };
  (globalThis as Record<string, unknown>).__RB_BRAND__ = cached.brand;
  return cached.brand;
}

/** Drops the cached brand, so the next request reads the file just saved. */
export function forgetBrand(): void {
  store.__RB_BRAND_CACHE__ = null;
}

/** Value for <html data-rb-brand>. */
export function brandDataAttr(): string {
  return JSON.stringify(loadBrand());
}

// Lets getBrand() in brand.ts load the brand on the server without importing node:fs.
(globalThis as Record<string, unknown>).__RB_BRAND_LOADER__ = loadBrand;
