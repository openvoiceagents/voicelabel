"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useBrandRequest } from "@/components/rb/host";
import { brandAsset, LOOKS } from "@/rb/brand";
import type { Theme } from "@/rb/theme";

import { LookPicker } from "./LookPicker";
import { type ThemeFile, ThemePanel } from "./ThemePanel";

type BrandForm = {
  name: string;
  primary_color: string;
  support_email: string;
  website_url: string;
  docs_url: string;
  terms_url: string;
  privacy_url: string;
  widget_global: string;
  look: string;
  tagline: string;
  /** One per line in the form; sent as newline-separated text. */
  highlights: string;
};
const EMPTY: BrandForm = { name: "", primary_color: "#4f46e5", support_email: "", website_url: "", docs_url: "", terms_url: "", privacy_url: "", widget_global: "", look: LOOKS[0], tagline: "", highlights: "" };
const FILES = [
  { key: "logo", label: "Logo", hint: "Shown on light backgrounds. PNG, SVG, JPEG or WebP, up to 1 MB." },
  { key: "logo-dark", label: "Logo for dark backgrounds", hint: "Optional. Falls back to the logo." },
  { key: "favicon", label: "Favicon", hint: "Optional. Generated from the name and color when empty." },
] as const;
type FileKey = (typeof FILES)[number]["key"];

export default function BrandingScreen() {
  const { ready, headers: authHeaders } = useBrandRequest();
  const [form, setForm] = useState<BrandForm>(EMPTY);
  const [theme, setTheme] = useState<Theme>({});
  const [customCss, setCustomCss] = useState("");
  const [canEdit, setCanEdit] = useState<boolean | null>(null);
  const [files, setFiles] = useState<Partial<Record<FileKey, File>>>({});
  const [remove, setRemove] = useState<Partial<Record<FileKey, boolean>>>({});
  const [status, setStatus] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const inputs = useRef<Partial<Record<FileKey, HTMLInputElement | null>>>({});
  const loaded = useRef(false);

  useEffect(() => {
    if (!ready || loaded.current) return;
    loaded.current = true;
    (async () => {
      const res = await fetch("/rb-api/brand", { headers: await authHeaders(), cache: "no-store" });
      if (!res.ok) return setStatus({ kind: "error", text: "Could not load the current brand." });
      const b = await res.json();
      setCanEdit(Boolean(b.can_edit));
      setForm({
        ...EMPTY,
        ...Object.fromEntries(Object.entries(b).filter(([k, v]) => k in EMPTY && typeof v === "string")),
        highlights: Array.isArray(b.highlights) ? b.highlights.join("\n") : "",
      });
      setTheme(b.theme ?? {});
      setCustomCss(typeof b.custom_css === "string" ? b.custom_css : "");
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setStatus(null);
    const body = new FormData();
    for (const [k, v] of Object.entries(form)) body.set(k, v);
    if (Object.keys(theme).length) body.set("theme", JSON.stringify(theme));
    body.set("custom_css", customCss);
    for (const f of FILES) {
      const file = files[f.key];
      if (file) body.set(f.key, file);
      if (remove[f.key]) body.set(`remove_${f.key}`, "1");
    }
    try {
      const res = await fetch("/rb-api/brand", { method: "PUT", body, headers: await authHeaders() });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus({ kind: "error", text: typeof data.detail === "string" ? data.detail : "Could not save the brand." });
      } else {
        setStatus({ kind: "ok", text: "Saved. Reloading to apply the new brand… Some text inside agent settings updates the next time the platform restarts." });
        setTimeout(() => window.location.reload(), 2500);
      }
    } catch {
      setStatus({ kind: "error", text: "Could not reach the server." });
    } finally {
      setSaving(false);
    }
  }

  usePreviewLook(canEdit === null ? null : form.look); // after the saved brand has loaded
  const importTheme = (f: ThemeFile) => {
    setForm({ ...form, look: f.look ?? form.look, primary_color: f.primary_color ?? form.primary_color });
    setTheme(f.theme ?? {});
    if (typeof f.custom_css === "string") setCustomCss(f.custom_css);
    setStatus({ kind: "ok", text: "Theme imported. Check the preview, then save." });
  };
  const set = (k: keyof BrandForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });
  const disabled = !canEdit || saving;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Branding</h1>
        <p className="mt-1 text-sm text-muted-foreground">Your platform&apos;s name, logo, color and links, used on every page and in the embed widget.</p>
      </div>
      {canEdit === false && <p role="status" className="rounded-lg border p-4 text-sm text-muted-foreground">Only the platform admin can change branding.</p>}
      <form onSubmit={save} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Identity</CardTitle>
            <CardDescription>The name and color people see.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="rb-name">Platform name</Label>
              <Input id="rb-name" required maxLength={60} value={form.name} onChange={set("name")} disabled={disabled} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="rb-color">Brand color</Label>
              <div className="flex items-center gap-3">
                <input id="rb-color" type="color" aria-label="Pick brand color" value={form.primary_color} onChange={set("primary_color")} disabled={disabled} className="h-9 w-12 cursor-pointer rounded border bg-transparent" />
                <Input aria-label="Brand color hex" value={form.primary_color} onChange={set("primary_color")} disabled={disabled} className="w-32 font-mono" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="rb-tagline">Tagline</Label>
              <Input id="rb-tagline" maxLength={120} value={form.tagline} onChange={set("tagline")} disabled={disabled} placeholder="Voice agents that answer, qualify and follow up." />
              <p className="text-xs text-muted-foreground">Shown on the sign-in page.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="rb-highlights">Highlights</Label>
              <textarea id="rb-highlights" rows={3} value={form.highlights} onChange={set("highlights")} disabled={disabled} placeholder={"Answers in under a second\nWorks with your phone numbers\nYour data stays on your server"} className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50" />
              <p className="text-xs text-muted-foreground">Optional. Up to three, one per line, 32 characters each. Shown under the tagline.</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Look</CardTitle>
            <CardDescription>The overall layout and style. People can still switch between light and dark. The full layout changes after saving.</CardDescription>
          </CardHeader>
          <CardContent>
            <LookPicker value={form.look} onChange={(look) => setForm({ ...form, look })} disabled={disabled} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Logos</CardTitle>
            <CardDescription>Leave empty to use a logo generated from the name and color.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {FILES.map((f) => (
              <div key={f.key} className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={brandAsset(f.key === "favicon" ? "favicon" : f.key)} alt="" className="h-10 w-auto max-w-[160px] rounded border bg-muted/30 p-1" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{f.label}</p>
                  <p className="text-xs text-muted-foreground">{files[f.key]?.name ?? (remove[f.key] ? "Will be removed" : f.hint)}</p>
                </div>
                <input ref={(el) => { inputs.current[f.key] = el; }} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon" className="hidden"
                  onChange={(e) => { const file = e.target.files?.[0]; if (file) { setFiles({ ...files, [f.key]: file }); setRemove({ ...remove, [f.key]: false }); } }} />
                <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => inputs.current[f.key]?.click()}>Upload</Button>
                <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={() => { setRemove({ ...remove, [f.key]: true }); setFiles({ ...files, [f.key]: undefined }); }}>Remove</Button>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Links and support</CardTitle>
            <CardDescription>Where help, documentation and legal links point. Empty documentation keeps the upstream docs.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {([
              ["support_email", "Support email", "help@yourcompany.com"],
              ["website_url", "Website", "https://yourcompany.com"],
              ["docs_url", "Documentation", "https://docs.yourcompany.com"],
              ["terms_url", "Terms of service", "https://yourcompany.com/terms"],
              ["privacy_url", "Privacy policy", "https://yourcompany.com/privacy"],
              ["widget_global", "Embed widget name", "AcmeWidget"],
            ] as [keyof BrandForm, string, string][]).map(([k, label, placeholder]) => (
              <div key={k} className="space-y-2">
                <Label htmlFor={`rb-${k}`}>{label}</Label>
                <Input id={`rb-${k}`} value={form[k]} placeholder={placeholder} onChange={set(k)} disabled={disabled} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Advanced theme</CardTitle>
            <CardDescription>Fine-tune the look: corners, spacing, font and colors. Changes show on this page right away and apply everywhere once saved.</CardDescription>
          </CardHeader>
          <CardContent>
            <ThemePanel theme={theme} primary={form.primary_color} onChange={setTheme} onImport={importTheme} disabled={disabled}
              exportData={() => ({ look: form.look, primary_color: form.primary_color, theme, custom_css: customCss })}
              onError={(text) => setStatus({ kind: "error", text })} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Custom CSS</CardTitle>
            <CardDescription>Last resort for changes the theme cannot make. Loaded after everything else, on every page. Up to 100 KB.</CardDescription>
          </CardHeader>
          <CardContent>
            <textarea aria-label="Custom CSS" rows={8} spellCheck={false} value={customCss} onChange={(e) => setCustomCss(e.target.value)} disabled={disabled}
              placeholder={'html[data-rb-look] [data-slot="card"] {\n  border-width: 2px;\n}'}
              className="w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50" />
          </CardContent>
        </Card>

        {status && <p role={status.kind === "error" ? "alert" : "status"} className={status.kind === "error" ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{status.text}</p>}
        <Button type="submit" disabled={disabled}>{saving ? "Saving…" : "Save branding"}</Button>
      </form>
    </div>
  );
}

/** Shows the picked look's colors and parts before saving; the saved look comes back on leave. */
function usePreviewLook(look: string | null) {
  const saved = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!look) return;
    const root = document.documentElement;
    if (saved.current === undefined) saved.current = root.dataset.rbLook;
    root.dataset.rbLook = look;
  }, [look]);
  useEffect(() => () => {
    if (saved.current) document.documentElement.dataset.rbLook = saved.current;
  }, []);
}
