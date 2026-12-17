import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadTemplate } from "@/lib/templates/registry";
import { NewProjectShell } from "@/components/templates/new-project-shell";
import { TemplateRequirements } from "@/components/organisms/new-project/template-requirements";
import { Notice } from "@/components/molecules/notice";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ template: string }> }): Promise<Metadata> {
  const t = await loadTemplate((await params).template, { registered: true });
  return { title: t ? `New ${t.name} project` : "New project" };
}

/** A new project on one template: what it needs (the form to fill it in is the next step). */
export default async function NewProjectFromTemplatePage({ params }: { params: Promise<{ template: string }> }) {
  const template = await loadTemplate((await params).template, { registered: true });
  if (!template) notFound();
  return (
    <NewProjectShell title={`New project: ${template.name}`} intro={template.description} back={{ href: "/editor/new", label: "All templates" }}>
      <Notice tone="info">The form to fill this in comes next. Below is everything a {template.name} project needs: send it to the client as the list of data and files to collect.</Notice>
      <TemplateRequirements template={template} />
    </NewProjectShell>
  );
}
