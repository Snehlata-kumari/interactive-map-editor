import type { Metadata } from "next";
import { requireUser } from "@/lib/server/gate";
import { notFound } from "next/navigation";
import { loadTemplate } from "@/lib/templates/registry";
import { linkFor, storageFor } from "@/lib/browser-store";
import { StorageMode } from "@/components/atoms/storage-mode";
import { NewProjectShell } from "@/components/templates/new-project-shell";
import { TemplateRequirements } from "@/components/organisms/new-project/template-requirements";
import { StartDraft } from "@/components/organisms/new-project/draft-actions";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ template: string }> }): Promise<Metadata> {
  const t = await loadTemplate((await params).template, { registered: true });
  return { title: t ? `New ${t.name} project` : "New project" };
}

/** A new project on one template: what it needs, and the button that starts its form (a draft). */
export default async function NewProjectFromTemplatePage({ params, searchParams }: { params: Promise<{ template: string }>; searchParams: Promise<{ browser?: string }> }) {
  await requireUser("/editor/new");
  const template = await loadTemplate((await params).template, { registered: true });
  if (!template) notFound();
  const mode = storageFor((await searchParams).browser);
  return (
    <NewProjectShell title={`New project: ${template.name}`} intro={template.description} back={{ href: linkFor("/editor/new", mode), label: "All templates" }}>
      <StorageMode mode={mode} />
      <StartDraft template={template} />
      <p className="text-xs text-ink-48">Everything a {template.name} project needs, the list of data and files to collect from the client:</p>
      <TemplateRequirements template={template} />
    </NewProjectShell>
  );
}
