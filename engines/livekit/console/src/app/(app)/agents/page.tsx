"use client";
// Agents: every agent, with a link to make a new one.
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/PageHeader";
import { useCan } from "@/components/rb/session";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { when } from "@/lib/time";

type Agent = { id: number; name: string; llm: string; updated_at: string };

export default function AgentsPage() {
  const canEdit = useCan()("agents.write");
  const [agents, setAgents] = useState<Agent[] | null>(null);
  useEffect(() => {
    void api<{ agents: Agent[] }>("/api/agents").then((r) => (!r.ok ? toast.error(r.error) : setAgents(r.data.agents)));
  }, []);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-6">
      <PageHeader
        title="Agents"
        description="Each agent answers calls with its own instructions, voice and services."
        action={canEdit && <Button asChild><Link href="/agents/new">New agent</Link></Button>}
      />
      {agents?.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">No agents yet. {canEdit ? "Make one to start answering calls." : "An editor can make one."}</CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Language model</TableHead>
                  <TableHead>Changed</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {agents?.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">
                      <Link className="hover:underline" href={`/agents/${a.id}`}>{a.name}</Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{a.llm}</TableCell>
                    <TableCell className="text-muted-foreground">{when(a.updated_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
