// Brand values usable from server and client components alike.
// Server: read through the loader brand.server.ts registers (see instrumentation).
// Browser: read once from <html data-rb-brand>, which the root layout renders.

import { LOOK_LIST } from "./looks.gen";
import type { NavSettings } from "./pages";
import type { Theme } from "./theme";

/** A look id: one folder in core/runtime/next/looks/. */
export type Look = (typeof LOOK_LIST)[number]["id"];
export const LOOKS: Look[] = LOOK_LIST.map((l) => l.id);
/** A stored look value, or the first look when it is missing or unknown. */
export function normalizeLook(v: unknown): Look {
  return (LOOKS as unknown[]).includes(v) ? (v as Look) : LOOKS[0];
}

export type Brand = {
  name: string;
  primary_color: string;
  support_email?: string;
  website_url?: string;
  docs_url?: string;
  terms_url?: string;
  privacy_url?: string;
  widget_global?: string;
  look?: Look;
  /** One line on the sign-in page. */
  tagline?: string;
  /** Up to three short points shown under the tagline. */
  highlights?: string[];
  /** Owner overrides on top of the look: corners, spacing, font, colors. */
  theme?: Theme;
  /** Owner's navigation: page order, names and hidden pages. */
  nav?: NavSettings;
  has_logo?: boolean;
  has_logo_dark?: boolean;
  has_favicon?: boolean;
  has_custom_css?: boolean;
  version?: string;
};

export const DEFAULT_BRAND: Brand = {
  name: "Voice Platform",
  primary_color: "#4f46e5",
  widget_global: "VoiceAgentWidget",
  look: LOOKS[0],
  tagline: "Voice agents that answer, qualify and follow up.",
  highlights: [],
};

const GLOBAL_KEY = "__RB_BRAND__";
let clientCache: Brand | null = null;

export function getBrand(): Brand {
  if (typeof window === "undefined") {
    // brand.server.ts registers a loader at server start (instrumentation), so code
    // that runs before the root layout, such as module-level constants, still sees the brand.
    const g = globalThis as Record<string, unknown>;
    const load = g.__RB_BRAND_LOADER__ as (() => Brand) | undefined;
    return (load ? load() : (g[GLOBAL_KEY] as Brand | undefined)) ?? DEFAULT_BRAND;
  }
  if (clientCache) return clientCache;
  try {
    const raw = document.documentElement.dataset.rbBrand;
    clientCache = raw ? { ...DEFAULT_BRAND, ...JSON.parse(raw) } : DEFAULT_BRAND;
  } catch {
    clientCache = DEFAULT_BRAND;
  }
  return clientCache!;
}

export function brandName(): string {
  return getBrand().name;
}

/** JavaScript global the embed widget exposes on customers' sites. */
export function brandWidgetGlobal(): string {
  return getBrand().widget_global || DEFAULT_BRAND.widget_global!;
}

/** Link targets the upstream pointed at its own site. Empty string when the owner has not set one. */
export function brandUrl(kind: "docs" | "website" | "terms" | "privacy" | "support", path = ""): string {
  const b = getBrand();
  const base =
    kind === "docs" ? b.docs_url :
    kind === "website" ? b.website_url :
    kind === "terms" ? b.terms_url :
    kind === "privacy" ? b.privacy_url :
    b.support_email ? `mailto:${b.support_email}` : "";
  if (!base) return "";
  return kind === "support" ? base : base.replace(/\/+$/, "") + path;
}

/** Asset URL with a version suffix so a new upload is not served from cache. */
export function brandAsset(asset: "logo" | "logo-dark" | "mark" | "favicon" | "custom.css"): string {
  const v = getBrand().version;
  return `/rb-assets/${asset}${v ? `?v=${encodeURIComponent(v)}` : ""}`;
}

/** The UI look the owner picked on the Branding page. */
export function brandLook(): Look {
  return normalizeLook(getBrand().look);
}
