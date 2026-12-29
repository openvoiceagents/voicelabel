// Home: what is set up, and the next step if something is missing.
import Link from "next/link";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/lib/server/db";
import { brandName } from "@/rb/brand";

export const dynamic = "force-dynamic";

const count = (sql: string) => Number((db().prepare(sql).get() as { n: number }).n);

export default function Home() {
  const agents = count("SELECT count(*) n FROM agents");
  const numbers = count("SELECT count(*) n FROM phone_numbers");
  const answered = count("SELECT count(*) n FROM phone_numbers WHERE agent_id IS NOT NULL");
  const keys = count("SELECT count(*) n FROM secrets");
  const today = count("SELECT count(*) n FROM calls WHERE started_at >= datetime('now', '-1 day')");

  const steps = [
    { done: keys > 0, title: "Add a provider key", text: "Agents need a service to hear, think and speak.", href: "/settings/providers" },
    { done: agents > 0, title: "Make an agent", text: "Write what it should say and choose its voice.", href: "/agents/new" },
    { done: answered > 0, title: "Connect a phone number", text: "Point a number from your carrier at an agent.", href: "/numbers" },
  ];
  const next = steps.find((s) => !s.done);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{brandName()}</h1>
        <p className="text-muted-foreground">Voice agents that answer your phone numbers.</p>
      </div>
      {next && (
        <Card className="border-primary">
          <CardHeader>
            <CardTitle>Next: {next.title}</CardTitle>
            <CardDescription>{next.text}</CardDescription>
          </CardHeader>
          <CardContent>
            <Link className="font-medium text-primary underline" href={next.href}>Go there</Link>
          </CardContent>
        </Card>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Agents", value: agents, href: "/agents" },
          { label: "Phone numbers", value: numbers, href: "/numbers" },
          { label: "Calls in the last day", value: today, href: "/calls" },
        ].map((s) => (
          <Link key={s.label} href={s.href}>
            <Card className="transition-colors hover:border-primary">
              <CardHeader>
                <CardDescription>{s.label}</CardDescription>
                <CardTitle className="text-3xl">{s.value}</CardTitle>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
