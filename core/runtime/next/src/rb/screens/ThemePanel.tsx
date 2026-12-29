"use client";

// Advanced theme on the Branding page: corners, spacing, font and colors on top of
// the look. The fields come from core/brand/schema.json (theme and $defs.palette),
// so a new field there shows up here. Changes preview live; Save stores them.
import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { BRAND_SCHEMA } from "@/rb/brand.schema";
import { brandProblem } from "@/rb/schema";
import { brandCss, type Palette, type Theme } from "@/rb/theme";

const PALETTE = Object.entries(BRAND_SCHEMA.$defs.palette.properties).map(([key, p]) => ({ key: key as keyof Palette, label: p.description }));
const DENSITIES = BRAND_SCHEMA.properties.theme.properties.density.enum;
const FONTS = BRAND_SCHEMA.properties.theme.properties.font.enum;
const FONT_NAMES: Record<string, string> = { system: "System", inter: "Inter", roboto: "Roboto Flex", serif: "Serif", mono: "Monospace" };
const field = "h-9 rounded-md border border-input bg-transparent px-2 text-sm disabled:opacity-50";

/** What Export writes and Import reads. */
export type ThemeFile = { look?: string; primary_color?: string; theme?: Theme; custom_css?: string };

type Props = {
  theme: Theme;
  primary: string;
  onChange: (theme: Theme) => void;
  onImport: (file: ThemeFile) => void;
  exportData: () => ThemeFile;
  disabled?: boolean;
  onError: (text: string) => void;
};

export function ThemePanel({ theme, primary, onChange, onImport, exportData, disabled, onError }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  usePreview(primary, theme);
  const set = (patch: Partial<Theme>) => onChange(compact({ ...theme, ...patch }));
  const setColor = (mode: "light" | "dark", key: keyof Palette, value: string | undefined) =>
    set({ [mode]: compact({ ...theme[mode], [key]: value }) });

  function download() {
    const blob = new Blob([JSON.stringify(exportData(), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "theme.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function upload(file: File) {
    try {
      const data = JSON.parse(await file.text()) as ThemeFile;
      const problem = brandProblem({ name: "check", primary_color: data.primary_color ?? primary, ...(data.look ? { look: data.look } : {}), ...(data.theme ? { theme: data.theme } : {}) });
      if (problem) return onError(`That theme file cannot be used: ${problem}`);
      onImport(data);
    } catch {
      onError("That file is not a theme exported from this page.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="rb-radius">Corners: {theme.radius === undefined ? "look default" : `${theme.radius} rem`}</Label>
          <input id="rb-radius" type="range" min={0} max={1.5} step={0.125} disabled={disabled} className="w-full accent-[var(--primary)]"
            value={theme.radius ?? 0.75} onChange={(e) => set({ radius: Number(e.target.value) })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="rb-density">Spacing</Label>
          <select id="rb-density" className={`${field} w-full`} disabled={disabled} value={theme.density ?? ""}
            onChange={(e) => set({ density: (e.target.value || undefined) as Theme["density"] })}>
            <option value="">Look default</option>
            {DENSITIES.map((d) => <option key={d} value={d}>{d[0].toUpperCase() + d.slice(1)}</option>)}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="rb-font">Font</Label>
          <select id="rb-font" className={`${field} w-full`} disabled={disabled} value={theme.font ?? ""}
            onChange={(e) => set({ font: (e.target.value || undefined) as Theme["font"] })}>
            <option value="">Look default</option>
            {FONTS.map((f) => <option key={f} value={f}>{FONT_NAMES[f] ?? f}</option>)}
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-muted-foreground"><th className="py-2 font-medium">Color</th><th className="font-medium">Light mode</th><th className="font-medium">Dark mode</th></tr>
          </thead>
          <tbody>
            {PALETTE.map(({ key, label }) => (
              <tr key={key} className="border-t">
                <td className="py-2 pr-4">{label}</td>
                {(["light", "dark"] as const).map((mode) => {
                  const v = theme[mode]?.[key];
                  return (
                    <td key={mode} className="py-2 pr-4">
                      <div className="flex items-center gap-2">
                        <input type="color" aria-label={`${label}, ${mode} mode`} disabled={disabled} value={v ?? (mode === "dark" ? "#000000" : "#ffffff")}
                          onChange={(e) => setColor(mode, key, e.target.value)} className="h-7 w-9 cursor-pointer rounded border bg-transparent" />
                        {v ? (
                          <button type="button" className="text-xs text-muted-foreground underline" disabled={disabled} onClick={() => setColor(mode, key, undefined)}>Reset</button>
                        ) : (
                          <span className="text-xs text-muted-foreground">Look default</span>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={download}>Export theme</Button>
        <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => fileInput.current?.click()}>Import theme</Button>
        <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={() => onChange({})}>Reset to the look</Button>
        <input ref={fileInput} type="file" accept="application/json,.json" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
        <a href="/settings/design" className="ml-auto text-sm underline">See every part in this theme</a>
      </div>
    </div>
  );
}

/** Drops empty values so the stored theme holds only real overrides. */
function compact<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && !(typeof v === "object" && !Object.keys(v).length))) as T;
}

/** Shows unsaved color and theme changes on the whole page; puts the saved ones back on leave. */
function usePreview(primary: string, theme: Theme) {
  const saved = useRef<string | null>(null);
  useEffect(() => {
    const el = document.getElementById("rb-theme");
    if (!el) return;
    if (saved.current === null) saved.current = el.textContent;
    el.textContent = brandCss(primary, theme);
  }, [primary, theme]);
  useEffect(() => () => {
    const el = document.getElementById("rb-theme");
    if (el && saved.current !== null) el.textContent = saved.current;
  }, []);
}
