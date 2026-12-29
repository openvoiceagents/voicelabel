"use client";
// API keys: for your own programs to call this console's API. A key acts as the member
// who made it, and is shown only once.
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { when } from "@/lib/time";

type Key = { id: number; name: string; prefix: string; email: string; created_at: string; last_used_at: string | null };

export default function ApiKeysPage() {
  const [keys, setKeys] = useState<Key[]>([]);
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await api<{ keys: Key[] }>("/api/api-keys");
    if (!r.ok) toast.error(r.error);
    else setKeys(r.data.keys);
  }, []);
  useEffect(() => void load(), [load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await api<{ key: string }>("/api/api-keys", { method: "POST", body: { name } });
    if (!r.ok) return void toast.error(r.error);
    setFresh(r.data.key);
    setName("");
    void load();
  };

  const revoke = async (k: Key) => {
    if (!confirm(`Revoke "${k.name}"? Programs using it stop working at once.`)) return;
    const r = await api(`/api/api-keys/${k.id}`, { method: "DELETE" });
    if (!r.ok) toast.error(r.error);
    void load();
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-6">
      <PageHeader title="API keys" description="For your own programs. Send a key as “Authorization: Bearer <key>”; it acts as the member who made it." />
      {fresh && (
        <Card className="border-primary">
          <CardHeader>
            <CardTitle>Copy your new key now</CardTitle>
            <CardDescription>It is not shown again. Keep it somewhere safe, like a password manager.</CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Input readOnly value={fresh} className="font-mono" onFocus={(e) => e.target.select()} />
            <Button onClick={() => void navigator.clipboard.writeText(fresh).then(() => toast.success("Copied."))}>Copy</Button>
            <Button variant="outline" onClick={() => setFresh(null)}>Done</Button>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Key</TableHead>
                <TableHead>Made by</TableHead>
                <TableHead>Last used</TableHead>
                <TableHead className="w-0" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {keys.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">No keys yet.</TableCell>
                </TableRow>
              )}
              {keys.map((k) => (
                <TableRow key={k.id}>
                  <TableCell className="font-medium">{k.name}</TableCell>
                  <TableCell className="font-mono text-muted-foreground">{k.prefix}…</TableCell>
                  <TableCell>{k.email}</TableCell>
                  <TableCell className="text-muted-foreground">{k.last_used_at ? when(k.last_used_at) : "Never"}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="sm" onClick={() => void revoke(k)}>Revoke</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <form onSubmit={create} className="flex max-w-xl gap-2">
        <Input required maxLength={80} placeholder="What will use it, like “CRM sync”" value={name} onChange={(e) => setName(e.target.value)} aria-label="Key name" />
        <Button type="submit">Create key</Button>
      </form>
    </div>
  );
}
