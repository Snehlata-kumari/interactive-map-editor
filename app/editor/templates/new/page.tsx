import type { Metadata } from "next";
import { requireUser } from "@/lib/server/gate";
import { NewProjectShell } from "@/components/templates/new-project-shell";
import { Notice } from "@/components/molecules/notice";
import { SURFACE } from "@/components/atoms/styles";

export const metadata: Metadata = { title: "New template" };

/** Registering a new kind of project. The step-by-step wizard comes later; this is how it's done today. */
export default async function NewTemplatePage() {
  await requireUser("/editor/templates/new");
  return (
    <NewProjectShell title="Create new template" back={{ href: "/editor/new", label: "All templates" }}>
      <Notice tone="info">A step-by-step wizard for this is coming. Until then a template is registered by hand, as below.</Notice>
      <section className={`${SURFACE} max-w-2xl space-y-3 p-4 text-xs leading-relaxed text-ink`}>
        <p>A template describes a kind of project as data, never code. It must be something the POC site&apos;s viewer can already show.</p>
        <ol className="list-decimal space-y-1.5 pl-4">
          <li>
            Copy the closest folder in <code>templates/</code> to <code>templates/&lt;new-id&gt;/</code> and set its <code>id</code>, <code>name</code>, <code>description</code> and <code>&quot;status&quot;: &quot;draft&quot;</code>.
          </li>
          <li>Edit its levels, the data each level needs, the project fields, the files to provide and the kinds of shared media (see <code>templates/README.md</code>).</li>
          <li>
            Point <code>example</code> at a project made on it and run <code>npm run templates:check</code>.
          </li>
          <li>
            When it passes, set <code>&quot;status&quot;: &quot;registered&quot;</code>: it then shows on the New project screen.
          </li>
        </ol>
      </section>
    </NewProjectShell>
  );
}
