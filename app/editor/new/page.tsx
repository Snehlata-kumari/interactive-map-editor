import type { Metadata } from "next";
import { requireUser } from "@/lib/server/gate";
import { loadTemplates } from "@/lib/templates/registry";
import { draftStore } from "@/lib/store/draft-store";
import { linkFor, storageFor } from "@/lib/browser-store";
import { StorageMode } from "@/components/atoms/storage-mode";
import { DraftList } from "@/components/organisms/new-project/draft-list";
import { NewProjectShell } from "@/components/templates/new-project-shell";
import { TemplateCard } from "@/components/organisms/new-project/template-card";
import { NewProjectForm } from "@/components/organisms/new-project/new-project-form";
import Link from "next/link";
import { LINK } from "@/components/atoms/styles";

export const metadata: Metadata = { title: "New project" };
export const dynamic = "force-dynamic";

/** New project: one card per registered template (templates/), and the separate way to make a template.
 *  Drafts are files in `npm run dev`; on a deployed site (or with `?browser`) they're kept in the browser. */
export default async function NewProjectPage({ searchParams }: { searchParams: Promise<{ browser?: string }> }) {
  await requireUser("/editor/new");
  const mode = storageFor((await searchParams).browser);
  const templates = await loadTemplates({ registered: true });
  const drafts = mode === "files" ? await draftStore.list() : [];
  return (
    <NewProjectShell
      title="New project"
      intro="Name it and choose a template, or Blank. A template takes the client's data step by step."
      back={{ href: linkFor("/editor", mode), label: "Back to the editor" }}
    >
      <StorageMode mode={mode} />
      <DraftList drafts={drafts} templates={templates} />
      <NewProjectForm templates={templates} />
      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-ink">Start from a template</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {templates.map((t) => (
            <TemplateCard key={t.id} template={t} href={linkFor(`/editor/new/${t.id}`, mode)} />
          ))}
        </div>
      </section>
      <p className="text-xs text-ink-48">
        None of these fit?{" "}
        <Link href="/editor/templates/new" className={LINK}>
          Create a new template
        </Link>
      </p>
      {templates.length === 0 && <p className="text-xs text-ink-48">No templates are available yet. Ask your developer to check them.</p>}
    </NewProjectShell>
  );
}
