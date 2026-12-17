import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadTemplate } from "@/lib/templates/registry";
import { NewProjectShell } from "@/components/templates/new-project-shell";
import { TemplateRequirements } from "@/components/organisms/new-project/template-requirements";
import { Notice } from "@/components/molecules/notice";
import { StartDraft } from "@/components/organisms/new-project/draft-actions";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ template: string }> }): Promise<Metadata> {
  const t = await loadTemplate((await params).template, { registered: true });
  return { title: t ? `New ${t.name} project` : "New project" };
}

/** A new project on one template: what it needs, and the button that starts its form (a draft). */
export default async function NewProjectFromTemplatePage({ params }: { params: Promise<{ template: string }> }) {
  const template = await loadTemplate((await params).template, { registered: true });
  if (!template) notFound();
  return (
    <NewProjectShell title={`New project: ${template.name}`} intro={template.description} back={{ href: "/editor/new", label: "All templates" }}>
      {process.env.NODE_ENV === "development" ? (
        <StartDraft template={template.id} />
      ) : (
        <Notice tone="info">New projects are made in the editor run locally (npm run dev).</Notice>
      )}
      <p className="text-xs text-ink-48">Everything a {template.name} project needs, the list of data and files to collect from the client:</p>
      <TemplateRequirements template={template} />
    </NewProjectShell>
  );
}
