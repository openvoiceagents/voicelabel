"use client";

// Style guide: every shared part in the current look and theme, on one page, so an
// owner (or someone writing a new look) can check a change everywhere at once.
import { Bot, Check, Phone, Plus, Search, Settings, Sparkles, Trash2, Users, Workflow } from "@/rb/icons";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { brandLook } from "@/rb/brand";
import { LOOK_LIST } from "@/rb/looks.gen";

const COLORS = ["primary", "background", "foreground", "card", "muted", "muted-foreground", "accent", "border", "input", "sidebar", "destructive", "ring"];
const VARIANTS = ["default", "secondary", "outline", "ghost", "destructive", "link"] as const;
const SIZES = ["sm", "default", "lg"] as const;
const ICONS = { Bot, Phone, Users, Workflow, Search, Settings, Sparkles, Plus, Check, Trash2 };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignScreen() {
  const look = LOOK_LIST.find((l) => l.id === brandLook());
  const [values, setValues] = useState<Record<string, string>>({});
  useEffect(() => {
    const read = () => {
      const s = getComputedStyle(document.documentElement);
      setValues(Object.fromEntries([...COLORS, "radius", "spacing", "rb-font"].map((c) => [c, s.getPropertyValue(`--${c}`).trim()])));
    };
    read();
    const obs = new MutationObserver(read);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-rb-look"] });
    return () => obs.disconnect();
  }, []);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-10 p-6">
      <div>
        <h1 className="text-3xl">Design</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Every part in the {look?.name ?? "current"} look with your theme. Change them on the <a className="underline" href="/settings/branding">Branding</a> page.
        </p>
      </div>

      <Section title="Colors">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {COLORS.map((c) => (
            <div key={c} className="space-y-1">
              <div className="h-14 rounded-[var(--radius)] border" style={{ background: `var(--${c})` }} />
              <p className="text-xs font-medium">{c}</p>
              <p className="truncate font-mono text-[11px] text-muted-foreground" title={values[c]}>{values[c]}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">Corner radius {values.radius} · spacing unit {values.spacing}</p>
      </Section>

      <Section title="Type">
        <div className="space-y-2">
          <p className="text-3xl font-semibold">Agents that answer every call</p>
          <p className="text-xl font-medium">Section heading</p>
          <p className="text-sm">Body text. Calls are recorded and summarized; follow-ups go out on their own.</p>
          <p className="text-xs text-muted-foreground">Secondary text and captions</p>
          <p className="font-mono text-xs text-muted-foreground">{values["rb-font"]}</p>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="space-y-3">
          {SIZES.map((size) => (
            <div key={size} className="flex flex-wrap items-center gap-2">
              {VARIANTS.map((v) => <Button key={v} variant={v} size={size}>{v === "default" ? "New agent" : v[0].toUpperCase() + v.slice(1)}</Button>)}
              <Button size="icon" variant="outline" aria-label="Add"><Plus /></Button>
              <Button size={size} disabled>Disabled</Button>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Badges">
        <div className="flex flex-wrap gap-2">
          {(["default", "secondary", "outline", "destructive", "success"] as const).map((v) => <Badge key={v} variant={v}>{v}</Badge>)}
        </div>
      </Section>

      <Section title="Fields">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="d-name">Agent name</Label><Input id="d-name" placeholder="Front desk" /></div>
          <div className="space-y-2"><Label htmlFor="d-off">Disabled</Label><Input id="d-off" disabled value="Read only" readOnly /></div>
          <div className="space-y-2 sm:col-span-2"><Label htmlFor="d-prompt">Prompt</Label><Textarea id="d-prompt" placeholder="You answer calls for…" /></div>
          <div className="flex items-center gap-2"><Checkbox id="d-check" defaultChecked /><Label htmlFor="d-check">Record calls</Label></div>
          <div className="flex items-center gap-2"><Switch id="d-switch" defaultChecked /><Label htmlFor="d-switch">Agent is live</Label></div>
        </div>
      </Section>

      <Section title="Tabs">
        <Tabs defaultValue="calls">
          <TabsList><TabsTrigger value="calls">Calls</TabsTrigger><TabsTrigger value="agents">Agents</TabsTrigger><TabsTrigger value="numbers">Numbers</TabsTrigger></TabsList>
          <TabsContent value="calls" className="pt-3 text-sm text-muted-foreground">Tab content.</TabsContent>
          <TabsContent value="agents" className="pt-3 text-sm text-muted-foreground">Agents tab.</TabsContent>
          <TabsContent value="numbers" className="pt-3 text-sm text-muted-foreground">Numbers tab.</TabsContent>
        </Tabs>
      </Section>

      <Section title="Cards and tables">
        <div className="grid gap-4 md:grid-cols-3">
          {["Calls today", "Answered", "Booked"].map((t, i) => (
            <Card key={t}><CardHeader><CardDescription>{t}</CardDescription><CardTitle className="text-2xl">{[128, "97%", 14][i]}</CardTitle></CardHeader></Card>
          ))}
        </div>
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader><TableRow><TableHead>Agent</TableHead><TableHead>Number</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Calls</TableHead></TableRow></TableHeader>
              <TableBody>
                {[["Front desk", "+1 555 0100", "Live", 82], ["After hours", "+1 555 0101", "Paused", 31], ["Renewals", "+1 555 0102", "Live", 15]].map(([a, n, s, c]) => (
                  <TableRow key={a}><TableCell className="font-medium">{a}</TableCell><TableCell>{n}</TableCell><TableCell><Badge variant={s === "Live" ? "default" : "secondary"}>{s}</Badge></TableCell><TableCell className="text-right">{c}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </Section>

      <Section title={`Icons (${look?.icons ?? ""})`}>
        <div className="flex flex-wrap gap-4">
          {Object.entries(ICONS).map(([name, Icon]) => (
            <div key={name} className="flex w-16 flex-col items-center gap-1 text-[11px] text-muted-foreground"><Icon className="size-6 text-foreground" />{name}</div>
          ))}
        </div>
      </Section>
    </div>
  );
}
