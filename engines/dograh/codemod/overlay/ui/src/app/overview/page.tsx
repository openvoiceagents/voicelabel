// Replaces upstream's overview page: a home built from the owner's own data,
// composed per look. No upstream marketing, badges or links.
//   glass:    large title, frosted stat tiles, grouped inset lists with chevrons
//   material: tonal stat cards, list items with avatars, extended action button
//   swiss:    oversized numbers between rules, ruled list, numbered steps
import { Bot, ChevronRight, Cpu, Megaphone, Phone, Plus } from "lucide-react";
import Link from "next/link";

import { getWorkflowsApiV1WorkflowFetchGet } from "@/client/sdk.gen";
import type { WorkflowListResponse } from "@/client/types.gen";
import { PageShell } from "@/components/layout/PageShell";
import { Button } from "@/components/ui/button";
import { getServerAccessToken } from "@/lib/auth/server";
import { brandLook, brandUrl } from "@/rb/brand";

export const dynamic = "force-dynamic";

type Agent = WorkflowListResponse;

async function loadAgents(): Promise<Agent[]> {
  const token = await getServerAccessToken();
  if (!token) return [];
  try {
    const res = await getWorkflowsApiV1WorkflowFetchGet({
      headers: { Authorization: `Bearer ${token}` },
      query: { status: "active" },
    });
    const data = res.data ? (Array.isArray(res.data) ? res.data : [res.data]) : [];
    return data.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  } catch {
    return [];
  }
}

const STEPS = [
  { href: "/model-configurations", icon: Cpu, title: "Connect your AI models", text: "Pick the speech and language models your agents use." },
  { href: "/telephony-configurations", icon: Phone, title: "Add a phone number", text: "Let agents take and make real calls." },
  { href: "/campaigns", icon: Megaphone, title: "Run a campaign", text: "Call a list of contacts with one agent." },
];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default async function OverviewPage() {
  const look = brandLook();
  const list = await loadAgents();
  const calls = list.reduce((n, a) => n + (a.total_runs || 0), 0);
  const recent = list.slice(0, 5);
  const busiest = calls ? [...list].sort((a, b) => b.total_runs - a.total_runs)[0].name : "—";
  const docs = brandUrl("docs");
  const stats = [
    { label: "Agents", value: String(list.length) },
    { label: "Calls handled", value: String(calls) },
    { label: "Busiest agent", value: busiest },
  ];
  const newAgentHref = "/workflow/create";

  if (look === "material") {
    return (
      <PageShell>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[2.25rem] font-normal leading-[2.75rem]">{list.length ? "Welcome back" : "Let's build your first agent"}</h1>
            <p className="mt-1 text-muted-foreground">
              {list.length ? `${plural(list.length, "agent", "agents")}, ${plural(calls, "call", "calls")} handled so far.` : "Design a conversation, connect models, give it a number."}
            </p>
          </div>
          <Link
            href={newAgentHref}
            className="inline-flex h-14 items-center gap-3 rounded-2xl bg-[var(--rb-primary-container)] px-5 font-medium text-[var(--rb-on-primary-container)] shadow-[var(--rb-shadow-2)] transition hover:brightness-[0.98]"
          >
            <Plus className="size-5" /> New agent
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl bg-[var(--rb-surface-3)] p-5">
              <p className="text-sm font-medium text-muted-foreground">{s.label}</p>
              <p className="mt-3 truncate text-[2rem] leading-10">{s.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <section className="rounded-2xl bg-[var(--rb-surface-1)] py-2">
            <div className="flex items-center justify-between px-5 py-3">
              <h2 className="text-lg font-medium">Recent agents</h2>
              <Button asChild variant="ghost" size="sm"><Link href="/workflow">View all</Link></Button>
            </div>
            {recent.length ? (
              <ul>
                {recent.map((a) => (
                  <li key={a.id}>
                    <Link href={`/workflow/${a.id}`} className="flex items-center gap-4 px-5 py-3 transition hover:bg-[color-mix(in_oklab,var(--primary)_8%,transparent)]">
                      <span className="grid size-10 place-items-center rounded-full bg-[var(--rb-primary-container)] text-[var(--rb-on-primary-container)]">
                        <Bot className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{a.name}</span>
                        <span className="block text-sm text-muted-foreground">{plural(a.total_runs, "call", "calls")}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-8 text-sm text-muted-foreground">No agents yet.</p>
            )}
          </section>

          <section className="space-y-3">
            {STEPS.map((s) => (
              <Link key={s.href} href={s.href} className="flex items-start gap-4 rounded-2xl bg-[var(--rb-surface-1)] p-4 transition hover:shadow-[var(--rb-shadow-1)]">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--rb-surface-3)] text-primary">
                  <s.icon className="size-5" />
                </span>
                <span>
                  <span className="block font-medium">{s.title}</span>
                  <span className="block text-sm text-muted-foreground">{s.text}</span>
                </span>
              </Link>
            ))}
          </section>
        </div>
        {docs && <DocsLine href={docs} />}
      </PageShell>
    );
  }

  if (look === "swiss") {
    return (
      <PageShell>
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-foreground pb-6">
          <h1 className="text-[3.5rem] font-bold leading-none tracking-[-0.045em]">Overview</h1>
          <Button asChild>
            <Link href={newAgentHref}><Plus className="size-4" /> New agent</Link>
          </Button>
        </div>

        <div className="grid border-b border-border sm:grid-cols-3">
          {stats.map((s, i) => (
            <div key={s.label} className={`py-8 ${i ? "sm:border-l sm:border-border sm:pl-8" : ""}`}>
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">{s.label}</p>
              <p className="mt-3 truncate text-5xl font-bold tabular-nums tracking-[-0.04em]">{s.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-12 grid gap-12 lg:grid-cols-12">
          <section className="lg:col-span-7">
            <div className="flex items-baseline justify-between border-b border-foreground pb-2">
              <h2 className="text-sm font-semibold">Recent agents</h2>
              <Link href="/workflow" className="text-sm underline underline-offset-4 hover:text-primary">View all</Link>
            </div>
            {recent.length ? (
              <ul>
                {recent.map((a) => (
                  <li key={a.id} className="border-b border-border">
                    <Link href={`/workflow/${a.id}`} className="group flex items-baseline justify-between py-3">
                      <span className="font-medium group-hover:text-primary">{a.name}</span>
                      <span className="text-sm tabular-nums text-muted-foreground">{plural(a.total_runs, "call", "calls")}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-6 text-sm text-muted-foreground">No agents yet.</p>
            )}
          </section>
          <section className="lg:col-span-5">
            <h2 className="border-b border-foreground pb-2 text-sm font-semibold">Next steps</h2>
            <ol>
              {STEPS.map((s, i) => (
                <li key={s.href} className="border-b border-border">
                  <Link href={s.href} className="group grid grid-cols-[2.5rem_1fr] py-4">
                    <span className="text-sm font-medium tabular-nums text-primary">{String(i + 1).padStart(2, "0")}</span>
                    <span>
                      <span className="block font-medium group-hover:underline group-hover:underline-offset-4">{s.title}</span>
                      <span className="block text-sm text-muted-foreground">{s.text}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        </div>
        {docs && <DocsLine href={docs} />}
      </PageShell>
    );
  }

  // glass
  return (
    <PageShell>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{new Date().toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" })}</p>
          <h1 className="mt-1 text-[2.125rem] font-bold leading-tight tracking-[-0.025em]">Home</h1>
        </div>
        <Button asChild>
          <Link href={newAgentHref}><Plus className="size-4" /> New agent</Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} data-slot="card" className="p-5">
            <p className="text-[13px] font-medium text-muted-foreground">{s.label}</p>
            <p className="mt-2 truncate text-[1.75rem] font-semibold tracking-[-0.02em]">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section>
          <div className="mb-2 flex items-baseline justify-between px-1">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.02em] text-muted-foreground">Recent agents</h2>
            <Link href="/workflow" className="text-sm font-medium text-primary">See all</Link>
          </div>
          <div data-slot="card" className="overflow-hidden">
            {recent.length ? (
              <ul className="divide-y divide-[var(--border)]">
                {recent.map((a) => (
                  <li key={a.id}>
                    <Link href={`/workflow/${a.id}`} className="flex items-center gap-3 px-4 py-3 transition hover:bg-[var(--accent)]">
                      <span className="grid size-8 place-items-center rounded-[9px] bg-primary text-primary-foreground shadow-sm">
                        <Bot className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium">{a.name}</span>
                      <span className="text-sm text-muted-foreground">{plural(a.total_runs, "call", "calls")}</span>
                      <ChevronRight className="size-4 text-muted-foreground/60" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">No agents yet. Create your first one to get started.</p>
            )}
          </div>
        </section>

        <section>
          <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-[0.02em] text-muted-foreground">Set up</h2>
          <div data-slot="card" className="overflow-hidden">
            <ul className="divide-y divide-[var(--border)]">
              {STEPS.map((s) => (
                <li key={s.href}>
                  <Link href={s.href} className="flex items-center gap-3 px-4 py-3 transition hover:bg-[var(--accent)]">
                    <span className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[color-mix(in_oklab,var(--primary)_14%,transparent)] text-primary">
                      <s.icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{s.title}</span>
                      <span className="block text-xs text-muted-foreground">{s.text}</span>
                    </span>
                    <ChevronRight className="size-4 text-muted-foreground/60" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
      {docs && <DocsLine href={docs} />}
    </PageShell>
  );
}

function DocsLine({ href }: { href: string }) {
  return (
    <p className="mt-10 text-sm text-muted-foreground">
      Need help?{" "}
      <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline-offset-4 hover:underline">
        Read the documentation
      </a>
    </p>
  );
}
