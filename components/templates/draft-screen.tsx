import type { Draft } from "@/lib/draft";
import type { ContractTemplate } from "@/lib/templates/manifest";
import { Notice } from "@/components/molecules/notice";
import { ProjectForm } from "@/components/organisms/new-project/project-form";
import { NewProjectShell } from "./new-project-shell";

/** A draft's page: the form generated from its template (or why it can't be shown). */
export function DraftScreen({ draft, template, back }: { draft: Draft; template: ContractTemplate | undefined; back: string }) {
  if (!template)
    return (
      <NewProjectShell title="New project" back={{ href: back, label: "All templates" }}>
        <Notice tone="error">This draft was made on the template “{draft.template.id}”, which is no longer in templates/.</Notice>
      </NewProjectShell>
    );
  return (
    <NewProjectShell title={`New ${template.name} project`} intro={template.description} back={{ href: back, label: "New project" }} wide>
      {template.version !== draft.template.version && (
        <Notice tone="warn">
          Started on version {draft.template.version} of the template; it is now {template.version}. The form follows the current version.
        </Notice>
      )}
      <ProjectForm template={template} initial={draft} />
    </NewProjectShell>
  );
}
