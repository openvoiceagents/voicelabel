"use client";
// Settings > Team: everyone in the workspace, their roles, and adding people.
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/PageHeader";
import { useSession } from "@/components/rb/session";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { AddMemberSection } from "@/rb/screens/team/AddMemberSection";
import { MemberRoleSelect } from "@/rb/screens/team/MemberRoleSelect";
import { type RoleOption, roleLabel } from "@/rb/screens/team/roles";

type Member = { id: number; email: string; role: string; created_at: string };
type Team = { me: number; can_manage: boolean; members: Member[]; roles: RoleOption[] };

export default function TeamPage() {
  const { id: me } = useSession();
  const [team, setTeam] = useState<Team | null>(null);

  const load = useCallback(async () => {
    const res = await api<Team>("/api/members");
    if (!res.ok) toast.error(res.error);
    else setTeam(res.data);
  }, []);
  useEffect(() => void load(), [load]);

  const changeRole = async (m: Member, role: string) => {
    const res = await api(`/api/members/${m.id}`, { method: "PATCH", body: { role } });
    if (!res.ok) toast.error(res.error);
    else toast.success(`${m.email} is now ${roleLabel(role)}.`);
    void load();
  };

  const remove = async (m: Member) => {
    if (!confirm(`Remove ${m.email}? They can no longer sign in.`)) return;
    const res = await api(`/api/members/${m.id}`, { method: "DELETE" });
    if (!res.ok) toast.error(res.error);
    void load();
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-6">
      <PageHeader title="Team" description="Everyone who can sign in to this workspace, and what each may do." />
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="w-0" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {team?.members.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="font-medium">
                    {m.email}
                    {m.id === me && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}
                  </TableCell>
                  <TableCell>
                    {team.can_manage && m.id !== me ? (
                      <MemberRoleSelect value={m.role} roles={team.roles} onChange={(r) => void changeRole(m, r)} disabled={!team.roles.find((r) => r.role === m.role)?.assignable} ariaLabel={`Role for ${m.email}`} />
                    ) : (
                      roleLabel(m.role)
                    )}
                  </TableCell>
                  <TableCell>
                    {team.can_manage && m.id !== me && (
                      <Button variant="ghost" size="sm" onClick={() => void remove(m)}>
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
      {team?.can_manage && <AddMemberSection roles={team.roles} onAdded={() => void load()} />}
    </div>
  );
}
