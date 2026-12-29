// One agent, read on the server so the form opens filled in.
import { notFound } from "next/navigation";

import { AgentForm } from "@/components/agents/AgentForm";
import { TestCall } from "@/components/agents/TestCall";
import { PageHeader } from "@/components/PageHeader";
import { getAgent } from "@/lib/server/agents";

export const dynamic = "force-dynamic";

export default async function AgentPage({ params }: { params: Promise<{ id: string }> }) {
  const agent = getAgent(Number((await params).id));
  if (!agent) notFound();
  const { id, name, instructions, greeting, language, llm, stt, tts, voice } = agent;
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-6">
      <PageHeader title={name} description="Changes apply to the next call." />
      <TestCall agentId={id} />
      <AgentForm id={id} initial={{ name, instructions, greeting, language, llm, stt, tts, voice }} />
    </div>
  );
}
