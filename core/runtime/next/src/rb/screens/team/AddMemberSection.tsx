"use client";
// "Add member" on the Team page. The admin enters the person's email, role and a starting
// password and passes the password on; nobody can make their own account. The request
// itself is the engine's (addMember in its host.ts).
import { useState } from "react";
import { toast } from "sonner";

import { addMember } from "@/components/rb/host";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { MemberRoleSelect } from "./MemberRoleSelect";
import { makePassword, type RoleOption } from "./roles";

export function AddMemberSection({ roles, onAdded }: { roles: RoleOption[] | null; onAdded?: () => void }) {
  const assignable = roles?.filter((r) => r.assignable) ?? [];
  const fallback = assignable.find((r) => r.role === "editor")?.role ?? assignable.at(-1)?.role ?? "";
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const chosen = role || fallback;
  const description = roles?.find((r) => r.role === chosen)?.description;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await addMember({ email: email.trim(), role: chosen, password: password || undefined });
    setSaving(false);
    if ("error" in res) {
      toast.error(res.error);
      return;
    }
    toast.success(
      res.created_account
        ? `${email.trim()} is added. Give them the starting password; they can change it under Account.`
        : `${email.trim()} already had an account and is added. They sign in with their own password.`,
    );
    setEmail("");
    setPassword("");
    onAdded?.();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add member</CardTitle>
        <CardDescription>Add someone to this workspace. There is no public sign-up, so you create their account here.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid max-w-xl gap-4">
          <div className="grid gap-2">
            <Label htmlFor="rb-member-email">Email</Label>
            <Input id="rb-member-email" type="email" required autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label>Role</Label>
            {assignable.length > 0 && <MemberRoleSelect value={chosen} roles={assignable} onChange={setRole} ariaLabel="Role for the new member" />}
            {description && <p className="text-sm text-muted-foreground">{description}</p>}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="rb-member-password">Starting password</Label>
            <div className="flex gap-2">
              <Input id="rb-member-password" type="text" autoComplete="new-password" minLength={8} spellCheck={false} value={password} onChange={(e) => setPassword(e.target.value)} />
              <Button type="button" variant="outline" onClick={() => setPassword(makePassword())}>
                Make one
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">Needed only if they have no account yet. Share it with them privately.</p>
          </div>
          <div>
            <Button type="submit" disabled={saving || !email.trim() || !chosen}>
              {saving ? "Adding..." : "Add member"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
