"use client";
// Settings > Providers: the keys for the speech and language services agents use. Keys
// are stored encrypted and never shown again; a saved key can be replaced or removed.
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/PageHeader";
import { useCan } from "@/components/rb/session";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { PROVIDERS } from "@/lib/providers";

/** Each service once, with every field it needs (a key, and a server address for your own server). */
const SERVICES = [...new Map(Object.values(PROVIDERS).flat().map((p) => [p.key, p])).values()];

export default function ProvidersPage() {
  const canEdit = useCan()("settings.write");
  const [set, setSet] = useState<string[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const r = await api<{ set: string[] }>("/api/providers");
    if (!r.ok) toast.error(r.error);
    else setSet(r.data.set);
  }, []);
  useEffect(() => void load(), [load]);

  const save = async (names: string[], clear = false) => {
    const body = Object.fromEntries(names.map((n) => [n, clear ? "" : (values[n] ?? "")]).filter(([, v]) => clear || v));
    if (!Object.keys(body).length) return;
    const r = await api("/api/providers", { method: "PUT", body });
    if (!r.ok) return void toast.error(r.error);
    toast.success(clear ? "Removed." : "Saved.");
    setValues({});
    void load();
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-6">
      <PageHeader title="Providers" description="Keys for the services your agents use to hear, think and speak. Each is stored encrypted on this server." />
      {SERVICES.map((p) => {
        const names = p.url ? [p.url, p.key] : [p.key];
        const saved = set.includes(p.key);
        return (
          <Card key={p.key}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {p.label} {saved ? <Badge variant="success">Key saved</Badge> : <Badge variant="outline">No key</Badge>}
              </CardTitle>
              <CardDescription>Used for {(Object.keys(PROVIDERS) as (keyof typeof PROVIDERS)[]).filter((k) => PROVIDERS[k].some((x) => x.key === p.key)).map((k) => ({ llm: "the language model", stt: "speech to text", tts: "text to speech" })[k]).join(", ")}.</CardDescription>
            </CardHeader>
            {canEdit && (
              <CardContent className="grid gap-4">
                {names.map((n) => (
                  <div key={n} className="grid gap-2">
                    <Label htmlFor={n}>{n.endsWith("_URL") ? "Server address" : "Key"}</Label>
                    <Input
                      id={n}
                      type={n.endsWith("_URL") ? "url" : "password"}
                      autoComplete="off"
                      placeholder={n.endsWith("_URL") ? (set.includes(n) ? "Saved; type to replace" : "https://llm.example.com/v1") : saved ? "Saved; type to replace" : "Paste the key"}
                      value={values[n] ?? ""}
                      onChange={(e) => setValues({ ...values, [n]: e.target.value })}
                    />
                  </div>
                ))}
                <div className="flex gap-2">
                  <Button onClick={() => void save(names)} disabled={!names.some((n) => values[n])}>Save</Button>
                  {saved && <Button variant="outline" onClick={() => confirm(`Remove the ${p.label} key? Agents using it stop working.`) && void save(names, true)}>Remove</Button>}
                </div>
              </CardContent>
            )}
          </Card>
        );
      })}
    </div>
  );
}
