"use client";
// Account: change your own password. Your other devices are signed out.
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/PageHeader";
import { useSession } from "@/components/rb/session";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";

export default function AccountPage() {
  const { email, role } = useSession();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const r = await api("/api/auth/password", { method: "POST", body: { current_password: current, new_password: next } });
    setSaving(false);
    if (!r.ok) return void toast.error(r.error);
    toast.success("Password changed. Your other devices are signed out.");
    setCurrent("");
    setNext("");
  };

  return (
    <div className="mx-auto w-full max-w-xl space-y-6 p-6">
      <PageHeader title="Account" description={`${email} · ${role}`} />
      <Card>
        <CardHeader>
          <CardTitle>Change password</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={save} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="pw-current">Current password</Label>
              <Input id="pw-current" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="pw-new">New password</Label>
              <Input id="pw-new" type="password" autoComplete="new-password" required minLength={8} value={next} onChange={(e) => setNext(e.target.value)} />
              <p className="text-sm text-muted-foreground">At least 8 characters.</p>
            </div>
            <div>
              <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Change password"}</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
