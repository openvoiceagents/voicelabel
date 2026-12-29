// One call: who, when, which agent, and the transcript for those whose role may read it.
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ROLE_PERMISSIONS, roleOfUser } from "@/lib/roles";
import { getCall } from "@/lib/server/calls";
import { currentUser } from "@/lib/server/session";
import { duration, when } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function CallPage({ params }: { params: Promise<{ id: string }> }) {
  const call = getCall(Number((await params).id));
  if (!call) notFound();
  const user = await currentUser();
  const content = !!user && ROLE_PERMISSIONS[roleOfUser(user)].includes("calls.content.read");

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-6">
      <PageHeader title={`Call from ${call.caller || "unknown"}`} description={`${when(call.started_at)} · ${duration(call.started_at, call.ended_at)}`} />
      <Card>
        <CardContent className="grid gap-2 pt-6 text-sm sm:grid-cols-2">
          <div>To: {call.callee || "—"}</div>
          <div>
            Agent: {call.agent_id ? <Link className="underline" href={`/agents/${call.agent_id}`}>{call.agent_name}</Link> : "—"}
          </div>
          <div>Status: {call.status === "active" ? "In progress" : "Ended"}</div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Transcript</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!content && <p className="text-muted-foreground">Your role cannot read transcripts.</p>}
          {content && call.transcript.length === 0 && <p className="text-muted-foreground">No transcript for this call.</p>}
          {content &&
            call.transcript.map((t, i) => (
              <div key={i} className={t.role === "agent" ? "pr-12" : "pl-12 text-right"}>
                <div className="text-xs text-muted-foreground">{t.role === "agent" ? call.agent_name ?? "Agent" : "Caller"}</div>
                <div className={`inline-block rounded-lg px-3 py-2 ${t.role === "agent" ? "bg-muted" : "bg-primary text-primary-foreground"}`}>{t.text}</div>
              </div>
            ))}
        </CardContent>
      </Card>
    </div>
  );
}
