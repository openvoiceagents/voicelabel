// The brand color and the owner's theme overrides (brand.theme) as CSS on top of
// the look's tokens. Used by RbHead on the server and by the Branding page's live preview.
// Values reach this file only after the schema check, so they are plain numbers,
// enum words and #rrggbb colors; colors are checked again here before they enter CSS.
import { readableOn } from "./color";

export type Palette = Partial<Record<"background" | "foreground" | "card" | "muted" | "muted-foreground" | "accent" | "border" | "sidebar" | "sidebar-foreground" | "destructive", string>>;
export type Theme = {
  radius?: number;
  density?: "compact" | "comfortable" | "spacious";
  font?: "system" | "inter" | "roboto" | "serif" | "mono";
  light?: Palette;
  dark?: Palette;
};

const HEX = /^#[0-9a-fA-F]{6}$/;
export const DENSITY = { compact: "0.22rem", comfortable: "0.25rem", spacious: "0.28rem" } as const;
export const FONTS = {
  system: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  inter: 'var(--font-rb-swiss), "Helvetica Neue", Arial, sans-serif',
  roboto: "var(--font-rb-material), Roboto, system-ui, sans-serif",
  serif: 'ui-serif, Georgia, "Times New Roman", serif',
  mono: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace',
} as const;
// Tokens that follow a color the owner set, so text stays readable on it.
const PAIRS: Record<string, string[]> = {
  card: ["popover"],
  foreground: ["card-foreground", "popover-foreground", "accent-foreground", "secondary-foreground"],
  accent: ["sidebar-accent"],
  border: ["input", "sidebar-border"],
};

function palette(p: Palette | undefined): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(p ?? {})) {
    if (!v || !HEX.test(v)) continue;
    out.push(`--${k}: ${v};`, ...(PAIRS[k] ?? []).map((t) => `--${t}: ${v};`));
  }
  return out;
}

/** CSS for the overrides; empty when there are none. Beats the look's own rules by specificity. */
export function themeCss(theme: Theme | undefined): string {
  if (!theme) return "";
  const base: string[] = [];
  if (typeof theme.radius === "number" && theme.radius >= 0 && theme.radius <= 1.5) base.push(`--radius: ${theme.radius}rem;`);
  if (theme.density && theme.density in DENSITY) base.push(`--spacing: ${DENSITY[theme.density]};`);
  if (theme.font && theme.font in FONTS) base.push(`--rb-font: ${FONTS[theme.font]};`);
  const light = palette(theme.light);
  const dark = palette(theme.dark);
  return [
    base.length && `html[data-rb-look]:root { ${base.join(" ")} }`,
    light.length && `html[data-rb-look]:root:not(.dark) { ${light.join(" ")} }`,
    dark.length && `html[data-rb-look].dark:root { ${dark.join(" ")} }`,
  ].filter(Boolean).join("\n");
}

/** Everything RbHead puts in <style id="rb-theme">. */
export function brandCss(primary: string, theme: Theme | undefined): string {
  const color = HEX.test(primary) ? primary : "#4f46e5";
  const fg = readableOn(color);
  return `:root, .dark { --primary: ${color}; --primary-foreground: ${fg}; --ring: ${color}; --sidebar-primary: ${color}; --sidebar-primary-foreground: ${fg}; }\n${themeCss(theme)}`;
}
