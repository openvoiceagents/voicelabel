"use client";
// Settings > Pages: the owner orders, renames and hides pages and groups. Changes show
// in the real navigation right away (previewNav) and apply to everyone once saved.
import { ArrowDown, ArrowUp } from "@/rb/icons";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RB_NAV, useBrandRequest } from "@/components/rb/host";
import { previewNav } from "@/rb/navPreview";
import { arrangeNav, type NavEntry, type NavSettings } from "@/rb/pages";

type Row = { id: string; title: string; fallback: string; hidden: boolean; locked: boolean };
type GroupRow = Row & { items: Row[] };

const DEFAULTS = new Map(RB_NAV.flatMap((g) => [[`g:${g.id}`, g.label], ...g.items.map((i) => [`p:${i.id}`, i.title] as const)]));

/** Every group and page, saved settings applied, with names left empty where they are the default. */
function rows(nav: NavSettings): GroupRow[] {
  const own = (key: string, title: string) => (title === DEFAULTS.get(key) ? "" : title);
  return arrangeNav(RB_NAV, nav, true).map((g) => ({
    id: g.id, title: own(`g:${g.id}`, g.label), fallback: DEFAULTS.get(`g:${g.id}`)!, hidden: g.hidden, locked: !!g.locked,
    items: g.items.map((i) => ({ id: i.id, title: own(`p:${i.id}`, i.title), fallback: DEFAULTS.get(`p:${i.id}`)!, hidden: i.hidden, locked: !!i.locked })),
  }));
}

function entry(r: Row): NavEntry {
  const e: NavEntry = { id: r.id };
  if (r.title.trim()) e.title = r.title.trim();
  if (r.hidden) e.hidden = true;
  return e;
}

/** The whole arrangement as brand.nav: every id in order, so the order is kept exactly. */
function settings(groups: GroupRow[]): NavSettings {
  return { groups: groups.map(entry), pages: groups.flatMap((g) => g.items.map(entry)) };
}

function move<T>(list: T[], from: number, by: number): T[] {
  const to = from + by;
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

function RowControls({ row, label, index, count, disabled, onMove, onChange }: {
  row: Row; label: string; index: number; count: number; disabled: boolean;
  onMove: (by: number) => void; onChange: (r: Row) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Button type="button" variant="ghost" size="icon" aria-label={`Move ${label} up`} disabled={disabled || index === 0} onClick={() => onMove(-1)}><ArrowUp /></Button>
      <Button type="button" variant="ghost" size="icon" aria-label={`Move ${label} down`} disabled={disabled || index === count - 1} onClick={() => onMove(1)}><ArrowDown /></Button>
      <Input aria-label={`Name for ${label}`} className="max-w-xs" maxLength={32} placeholder={row.fallback} value={row.title} disabled={disabled}
        onChange={(e) => onChange({ ...row, title: e.target.value })} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" aria-label={`Show ${label}`} checked={!row.hidden} disabled={disabled || row.locked}
          onChange={(e) => onChange({ ...row, hidden: !e.target.checked })} />
        {row.locked ? "Always shown" : "Show"}
      </label>
    </div>
  );
}

export default function PagesScreen() {
  const { ready, headers: authHeaders } = useBrandRequest();
  const [groups, setGroups] = useState<GroupRow[]>(() => rows({}));
  const [canEdit, setCanEdit] = useState<boolean | null>(null);
  const [status, setStatus] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    if (!ready || loaded.current) return;
    loaded.current = true;
    (async () => {
      const res = await fetch("/rb-api/brand", { headers: await authHeaders(), cache: "no-store" });
      if (!res.ok) return setStatus({ kind: "error", text: "Could not load the current page settings." });
      const b = await res.json();
      setCanEdit(Boolean(b.can_edit));
      setGroups(rows(b.nav ?? {}));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // Show the arrangement in the real navigation while this page is open.
  useEffect(() => {
    if (canEdit) previewNav(settings(groups));
  }, [groups, canEdit]);
  useEffect(() => () => previewNav(null), []);

  const setGroup = (gi: number, g: GroupRow) => setGroups(groups.map((x, i) => (i === gi ? g : x)));

  async function save() {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/rb-api/brand/nav", {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ nav: settings(groups) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setStatus({ kind: "error", text: typeof data.detail === "string" ? data.detail : "Could not save the page settings." });
      else {
        setStatus({ kind: "ok", text: "Saved. Reloading to apply the new navigation…" });
        setTimeout(() => window.location.reload(), 1500);
      }
    } catch {
      setStatus({ kind: "error", text: "Could not reach the server. Try again." });
    } finally {
      setSaving(false);
    }
  }

  const disabled = !canEdit || saving;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Pages</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Order, rename or hide the pages in the navigation. Changes show in the navigation right away and apply to everyone once saved.
          Hiding a page removes it from the menu and sends old links to Home; what each member may do is still set by their role.
        </p>
      </div>
      {canEdit === false && <p role="status" className="rounded-lg border p-4 text-sm text-muted-foreground">Only the platform admin can change pages.</p>}
      {groups.map((g, gi) => (
        <Card key={g.id} data-group={g.id}>
          <CardHeader>
            <CardTitle className="sr-only">{g.title || g.fallback}</CardTitle>
            <CardDescription className="sr-only">Group of pages</CardDescription>
            <RowControls row={g} label={`group ${g.fallback}`} index={gi} count={groups.length} disabled={disabled}
              onMove={(by) => setGroups(move(groups, gi, by))} onChange={(r) => setGroup(gi, { ...g, ...r })} />
          </CardHeader>
          <CardContent className="space-y-2 pl-10">
            {g.items.map((p, pi) => (
              <div key={p.id} data-page={p.id}>
                <RowControls row={p} label={p.fallback} index={pi} count={g.items.length} disabled={disabled || g.hidden}
                  onMove={(by) => setGroup(gi, { ...g, items: move(g.items, pi, by) })}
                  onChange={(r) => setGroup(gi, { ...g, items: g.items.map((x, i) => (i === pi ? r : x)) })} />
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
      <div className="flex items-center justify-end gap-3">
        {status && <p role={status.kind === "error" ? "alert" : "status"} className={status.kind === "error" ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{status.text}</p>}
        <Button type="button" variant="outline" disabled={disabled} onClick={() => setGroups(rows({}))}>Reset to default</Button>
        <Button type="button" disabled={disabled} onClick={save}>{saving ? "Saving…" : "Save pages"}</Button>
      </div>
    </div>
  );
}
