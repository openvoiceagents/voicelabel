"use client";
// Creating or editing an agent: what it says, and the services it uses.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useCan } from "@/components/rb/session";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { PROVIDERS } from "@/lib/providers";

import { ServicePicker } from "./ServicePicker";

export type AgentFields = { name: string; instructions: string; greeting: string; language: string; llm: string; stt: string; tts: string; voice: string };

const first = (k: keyof typeof PROVIDERS) => `${PROVIDERS[k][0].id}/${PROVIDERS[k][0].models[0]}`;
export const NEW_AGENT: AgentFields = { name: "", instructions: "", greeting: "", language: "en", llm: first("llm"), stt: first("stt"), tts: first("tts"), voice: "" };

export function AgentForm({ id, initial }: { id?: number; initial: AgentFields }) {
  const router = useRouter();
  const canEdit = useCan()("agents.write");
  const [a, setA] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [keysSet, setKeysSet] = useState<string[] | null>(null);
  const set = (k: keyof AgentFields) => (v: string) => setA((x) => ({ ...x, [k]: v }));
  const ttsProvider = PROVIDERS.tts.find((p) => a.tts.startsWith(`${p.id}/`));

  useEffect(() => {
    void api<{ set: string[] }>("/api/providers").then((r) => setKeysSet(r.ok ? r.data.set : null));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await api<{ id: number }>(id ? `/api/agents/${id}` : "/api/agents", { method: id ? "PUT" : "POST", body: a });
    setSaving(false);
    if (!res.ok) return void toast.error(res.error);
    toast.success(`${a.name} is saved.`);
    if (!id) router.replace(`/agents/${res.data.id}`);
  };

  const remove = async () => {
    if (!id || !confirm(`Delete ${a.name}? This cannot be undone.`)) return;
    const res = await api(`/api/agents/${id}`, { method: "DELETE" });
    if (!res.ok) return void toast.error(res.error);
    router.replace("/agents");
  };

  return (
    <form onSubmit={save} className="space-y-6">
      <fieldset disabled={!canEdit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>What it says</CardTitle>
            <CardDescription>The agent follows the instructions on every call and opens with the greeting.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="agent-name">Name</Label>
              <Input id="agent-name" required maxLength={80} value={a.name} onChange={(e) => set("name")(e.target.value)} placeholder="Front desk" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="agent-greeting">Greeting</Label>
              <Input id="agent-greeting" maxLength={500} value={a.greeting} onChange={(e) => set("greeting")(e.target.value)} placeholder="Hi, thanks for calling. How can I help?" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="agent-instructions">Instructions</Label>
              <Textarea id="agent-instructions" rows={12} maxLength={20000} value={a.instructions} onChange={(e) => set("instructions")(e.target.value)} placeholder="You answer calls for ... Keep answers short. If you do not know, offer to take a message." />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="agent-language">Language</Label>
              <Input id="agent-language" className="w-32" maxLength={16} value={a.language} onChange={(e) => set("language")(e.target.value)} placeholder="en" />
              <p className="text-sm text-muted-foreground">A language code such as en, es or hi. Speech to text listens for it.</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Services</CardTitle>
            <CardDescription>Which services hear the caller, think and speak. Their keys are set once for the whole workspace.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6">
            <ServicePicker kind="stt" value={a.stt} onChange={set("stt")} keysSet={keysSet} />
            <ServicePicker kind="llm" value={a.llm} onChange={set("llm")} keysSet={keysSet} />
            <ServicePicker kind="tts" value={a.tts} onChange={set("tts")} keysSet={keysSet} />
            <div className="grid gap-2">
              <Label htmlFor="agent-voice">Voice</Label>
              <Input id="agent-voice" className="w-64" maxLength={120} list="voices" value={a.voice} onChange={(e) => set("voice")(e.target.value)} placeholder="The service's default" />
              <datalist id="voices">
                {ttsProvider?.voices?.map((v) => (
                  <option key={v} value={v} />
                ))}
              </datalist>
              <p className="text-sm text-muted-foreground">A voice name or id from the text to speech service.</p>
            </div>
          </CardContent>
        </Card>
      </fieldset>
      {canEdit && (
        <div className="flex gap-2">
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : id ? "Save agent" : "Create agent"}
          </Button>
          {id && (
            <Button type="button" variant="outline" onClick={() => void remove()}>
              Delete
            </Button>
          )}
        </div>
      )}
    </form>
  );
}
