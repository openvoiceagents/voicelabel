// New agent.
import { AgentForm, NEW_AGENT } from "@/components/agents/AgentForm";
import { PageHeader } from "@/components/PageHeader";

export default function NewAgentPage() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-6">
      <PageHeader title="New agent" description="Write what it should do, then choose how it hears, thinks and speaks." />
      <AgentForm initial={NEW_AGENT} />
    </div>
  );
}
