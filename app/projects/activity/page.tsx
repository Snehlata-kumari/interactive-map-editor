import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card } from "@/components/atoms/card";
import { NewProjectShell } from "@/components/templates/new-project-shell";
import { activity } from "@/lib/server/activity";
import { requireUser } from "@/lib/server/gate";
import { findProject } from "@/lib/server/team-projects";

export const metadata: Metadata = { title: "Activity" };

const when = (at: Date | string) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

/** ?project=<id>: who did what there (anyone on it). Without it: everything, admins only. */
export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const id = (await searchParams).project;
  const user = await requireUser(id ? `/projects/activity?project=${encodeURIComponent(id)}` : "/projects/activity", { account: true, admin: !id });
  let title = "All activity";
  if (id) {
    const found = await findProject(user!, id, "view");
    if (found instanceof Response) notFound();
    title = found.title;
  }
  const entries = await activity(id ?? null);
  return (
    <NewProjectShell narrow title={title} intro="Who did what, newest first. Times are UTC; entries are kept for a year." back={{ href: "/projects", label: "All projects" }}>
      <Card className="py-3 text-ink">
        {!entries.length && <p className="py-2 text-muted-foreground">Nothing recorded yet.</p>}
        <ul className="divide-y divide-border">
          {entries.map((e) => (
            <li key={e.id} className="py-2">
              <span className="block">
                <span className="font-medium">{e.by}</span> {e.action}
                {!id && e.project && <> · {e.project}</>}
              </span>
              <span className="block break-words text-muted-foreground">
                {when(e.at)}
                {e.detail && ` · ${e.detail}`}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </NewProjectShell>
  );
}
