"use client";

import { FilePlus2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PRIMARY_BUTTON } from "@/components/atoms/styles";
import { Spinner } from "@/components/atoms/spinner";
import { Select } from "@/components/molecules/select";
import { createDraft, draftHref, newBlankProject } from "@/lib/draft-client";
import type { ContractTemplate } from "@/lib/templates/manifest";
import { FORM_INPUT } from "./form-ui";

/**
 * The quickest start: a name and a template. Blank goes straight into an empty
 * editor; a template opens its form (a draft) with the name filled in.
 */
export function NewProjectForm({ templates }: { templates: ContractTemplate[] }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [template, setTemplate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError("Give the project a name first");
    setBusy(true);
    setError(undefined);
    try {
      const chosen = templates.find((t) => t.id === template);
      if (chosen) return router.push(draftHref(`/editor/drafts/${await createDraft(chosen, title.trim())}`));
      await newBlankProject(title);
      router.push(draftHref("/editor"));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={create} noValidate className="rounded-xl border border-hairline bg-surface p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-selected text-action">
          <FilePlus2 className="size-5" aria-hidden />
        </span>
        <span className="min-w-48 flex-1">
          <label htmlFor="blank-title" className="block text-sm font-semibold text-ink">
            Project name
          </label>
          <span className="block text-xs text-ink-48">{template ? "Opens the template's form; the project is made from it at the end." : "Add your own pictures and draw on them. The project open now is kept."}</span>
        </span>
        <input id="blank-title" className={`${FORM_INPUT} !w-64`} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Marina Residences" aria-invalid={!!error || undefined} />
        <Select
          value={template}
          onChange={setTemplate}
          aria-label="Template for the new project"
          className="!h-8 !w-56"
          options={[{ value: "", label: "Blank (no template)" }, ...templates.map((t) => ({ value: t.id, label: `${t.name} · v${t.version}` }))]}
        />
        <button type="submit" className={PRIMARY_BUTTON} disabled={busy}>
          {busy && <Spinner className="size-3.5" />}
          {template ? "Continue" : "Create and open"}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs text-danger">
          {error}
        </p>
      )}
    </form>
  );
}
