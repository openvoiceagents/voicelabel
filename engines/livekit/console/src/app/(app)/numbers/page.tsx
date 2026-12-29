"use client";
// Phone numbers: each number the carrier sends here, and which agent answers it.
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/PageHeader";
import { useCan } from "@/components/rb/session";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";

type PhoneNumber = { id: number; number: string; label: string; agent_id: number | null };
type Agent = { id: number; name: string };
const NONE = "none";

function AgentSelect({ value, agents, onChange, disabled }: { value: number | null; agents: Agent[]; onChange: (id: number | null) => void; disabled?: boolean }) {
  return (
    <Select value={value ? String(value) : NONE} onValueChange={(v) => onChange(v === NONE ? null : Number(v))} disabled={disabled}>
      <SelectTrigger className="w-56" aria-label="Agent that answers">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NONE}>Nobody (calls not answered)</SelectItem>
        {agents.map((a) => (
          <SelectItem key={a.id} value={String(a.id)}>
            {a.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export default function NumbersPage() {
  const canEdit = useCan()("numbers.write");
  const [numbers, setNumbers] = useState<PhoneNumber[]>([]);
  const [host, setHost] = useState("");
  const [agents, setAgents] = useState<Agent[]>([]);
  const [form, setForm] = useState({ number: "", label: "", agent_id: null as number | null, allowed_addresses: "", auth_username: "", auth_password: "" });
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    const [n, a] = await Promise.all([api<{ numbers: PhoneNumber[]; sip_host: string }>("/api/numbers"), api<{ agents: Agent[] }>("/api/agents")]);
    if (!n.ok) toast.error(n.error);
    else (setNumbers(n.data.numbers), setHost(n.data.sip_host));
    if (a.ok) setAgents(a.data.agents);
  }, []);
  useEffect(() => void load(), [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdding(true);
    const res = await api("/api/numbers", { method: "POST", body: form });
    setAdding(false);
    if (!res.ok) return void toast.error(res.error);
    toast.success(`${form.number} is added.`);
    setForm({ number: "", label: "", agent_id: null, allowed_addresses: "", auth_username: "", auth_password: "" });
    void load();
  };

  const setAgent = async (n: PhoneNumber, agentId: number | null) => {
    const res = await api(`/api/numbers/${n.id}`, { method: "PATCH", body: { agent_id: agentId } });
    if (!res.ok) toast.error(res.error);
    void load();
  };

  const remove = async (n: PhoneNumber) => {
    if (!confirm(`Remove ${n.number}? Calls to it stop being answered here.`)) return;
    const res = await api(`/api/numbers/${n.id}`, { method: "DELETE" });
    if (!res.ok) toast.error(res.error);
    void load();
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-6">
      <PageHeader title="Phone numbers" description="Numbers from your phone carrier, and the agent that answers each one." />
      {host && (
        <p className="text-sm text-muted-foreground">
          In your carrier&apos;s settings, send calls for these numbers to <code className="rounded bg-muted px-1">sip:{host}:5060</code>.
        </p>
      )}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Number</TableHead>
                <TableHead>Answered by</TableHead>
                <TableHead className="w-0" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {numbers.length === 0 && (
                <TableRow>
                  <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
                    No numbers yet.
                  </TableCell>
                </TableRow>
              )}
              {numbers.map((n) => (
                <TableRow key={n.id}>
                  <TableCell>
                    <div className="font-medium">{n.number}</div>
                    {n.label && <div className="text-sm text-muted-foreground">{n.label}</div>}
                  </TableCell>
                  <TableCell>
                    <AgentSelect value={n.agent_id} agents={agents} onChange={(id) => void setAgent(n, id)} disabled={!canEdit} />
                  </TableCell>
                  <TableCell>
                    {canEdit && (
                      <Button variant="ghost" size="sm" onClick={() => void remove(n)}>
                        Remove
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      {canEdit && (
        <Card>
          <CardHeader>
            <CardTitle>Add a number</CardTitle>
            <CardDescription>Only calls from your carrier are accepted. Give its addresses, a username and password, or both.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={add} className="grid max-w-xl gap-4">
              <div className="grid gap-2">
                <Label htmlFor="n-number">Number</Label>
                <Input id="n-number" required placeholder="+14155550123" value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="n-label">Label</Label>
                <Input id="n-label" maxLength={80} placeholder="Main line" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
              </div>
              <div className="grid gap-2">
                <Label>Answered by</Label>
                <AgentSelect value={form.agent_id} agents={agents} onChange={(id) => setForm({ ...form, agent_id: id })} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="n-addresses">Carrier addresses</Label>
                <Input id="n-addresses" placeholder="203.0.113.0/24, 198.51.100.7" value={form.allowed_addresses} onChange={(e) => setForm({ ...form, allowed_addresses: e.target.value })} />
                <p className="text-sm text-muted-foreground">Your carrier lists the addresses its calls come from.</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="n-user">Username</Label>
                  <Input id="n-user" autoComplete="off" value={form.auth_username} onChange={(e) => setForm({ ...form, auth_username: e.target.value })} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="n-pass">Password</Label>
                  <Input id="n-pass" type="password" autoComplete="new-password" value={form.auth_password} onChange={(e) => setForm({ ...form, auth_password: e.target.value })} />
                </div>
              </div>
              <div>
                <Button type="submit" disabled={adding || !form.number.trim()}>
                  {adding ? "Adding..." : "Add number"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
