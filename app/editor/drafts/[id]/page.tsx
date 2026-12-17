import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { draftStore } from "@/lib/store/draft-store";
import { loadTemplate } from "@/lib/templates/registry";
import { NewProjectShell } from "@/components/templates/new-project-shell";
import { ProjectForm } from "@/components/organisms/new-project/project-form";
import { Notice } from "@/components/molecules/notice";

export const metadata: Metadata = { title: "New project" };
export const dynamic = "force-dynamic";

/** A draft of a new project: the form generated from its template. Dev only, like every write. */
export default async function DraftPage({ params }: { params: Promise<{ id: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const draft = await draftStore.get((await params).id);
  if (!draft) notFound();
  const template = await loadTemplate(draft.template.id);
  if (!template)
    return (
      <NewProjectShell title="New project" back={{ href: "/editor/new", label: "All templates" }}>
        <Notice tone="error">This draft was made on the template “{draft.template.id}”, which is no longer in templates/.</Notice>
      </NewProjectShell>
    );
  return (
    <NewProjectShell title={`New ${template.name} project`} intro={template.description} back={{ href: "/editor/new", label: "New project" }} wide>
      {template.version !== draft.template.version && (
        <Notice tone="warn">
          Started on version {draft.template.version} of the template; it is now {template.version}. The form follows the current version.
        </Notice>
      )}
      <ProjectForm template={template} initial={draft} />
    </NewProjectShell>
  );
}
