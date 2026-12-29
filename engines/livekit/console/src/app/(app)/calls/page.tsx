"use client";
// Calls: every call, newest first.
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { duration, when } from "@/lib/time";

type Call = { id: number; agent_name: string | null; caller: string; callee: string; status: string; started_at: string; ended_at: string | null };

export default function CallsPage() {
  const [calls, setCalls] = useState<Call[] | null>(null);
  useEffect(() => {
    void api<{ calls: Call[] }>("/api/calls").then((r) => (!r.ok ? toast.error(r.error) : setCalls(r.data.calls)));
  }, []);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-6">
      <PageHeader title="Calls" description="Every call your agents answered, with its transcript." />
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>From</TableHead>
                <TableHead>To</TableHead>
                <TableHead>Agent</TableHead>
                <TableHead>Length</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {calls?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    No calls yet. They show here once a phone number is answered by an agent.
                  </TableCell>
                </TableRow>
              )}
              {calls?.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <Link className="font-medium hover:underline" href={`/calls/${c.id}`}>{when(c.started_at)}</Link>
                  </TableCell>
                  <TableCell>{c.caller || "Unknown"}</TableCell>
                  <TableCell className="text-muted-foreground">{c.callee}</TableCell>
                  <TableCell>{c.agent_name ?? "—"}</TableCell>
                  <TableCell>{c.status === "active" ? <Badge variant="success">Live</Badge> : duration(c.started_at, c.ended_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
