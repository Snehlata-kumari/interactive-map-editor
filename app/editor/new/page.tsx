import type { Metadata } from "next";
import { loadTemplates } from "@/lib/templates/registry";
import { draftStore } from "@/lib/store/draft-store";
import { DraftList } from "@/components/organisms/new-project/draft-list";
import { NewProjectShell } from "@/components/templates/new-project-shell";
import { TemplateCard } from "@/components/organisms/new-project/template-card";
import { NewProjectForm } from "@/components/organisms/new-project/new-project-form";
import Link from "next/link";
import { LINK } from "@/components/atoms/styles";

export const metadata: Metadata = { title: "New project" };
export const dynamic = "force-dynamic";

/** New project: one card per registered template (templates/), and the separate way to make a template. */
export default async function NewProjectPage() {
  const templates = await loadTemplates({ registered: true });
  const drafts = process.env.NODE_ENV === "development" ? await draftStore.list() : [];
  return (
    <NewProjectShell
      title="New project"
      intro="Name it and choose a template, or Blank. A template takes the client's data step by step."
    >
      <DraftList drafts={drafts} templates={templates} />
      {process.env.NODE_ENV === "development" && <NewProjectForm templates={templates.map(({ id, name, version }) => ({ id, name, version }))} />}
      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-ink">Start from a template</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {templates.map((t) => (
            <TemplateCard key={t.id} template={t} href={`/editor/new/${t.id}`} />
          ))}
        </div>
      </section>
      <p className="text-xs text-ink-48">
        None of these fit?{" "}
        <Link href="/editor/templates/new" className={LINK}>
          Create a new template
        </Link>
      </p>
      {templates.length === 0 && <p className="text-xs text-ink-48">No registered templates in templates/ (npm run templates:check lists what&apos;s wrong).</p>}
    </NewProjectShell>
  );
}
