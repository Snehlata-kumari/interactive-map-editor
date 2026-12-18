"use client";

import { useEffect, useState } from "react";
import { getDraft, linkFor, loadLocal, setEditorStorage } from "@/lib/browser-store";
import type { Draft } from "@/lib/draft";
import type { ContractTemplate } from "@/lib/templates/manifest";
import { Notice } from "@/components/molecules/notice";
import { Spinner } from "@/components/atoms/spinner";
import { DraftScreen } from "./draft-screen";
import { NewProjectShell } from "./new-project-shell";

/**
 * A draft kept in this browser (a deployed site, or `?browser` in dev): read
 * here, its uploads made viewable, then the same page as in `npm run dev`.
 */
export function BrowserDraft({ id, templates }: { id: string; templates: ContractTemplate[] }) {
  setEditorStorage("browser");
  const [draft, setDraft] = useState<Draft | null>();
  const [error, setError] = useState<string>();
  const back = linkFor("/editor/new", "browser");

  useEffect(() => {
    let live = true;
    getDraft(id)
      .then(async (d) => {
        if (d) await loadLocal(d.files.map((f) => f.src));
        if (live) setDraft(d ?? null);
      })
      .catch((e: Error) => live && setError(e.message || "This browser can't store data (private window?)"));
    return () => {
      live = false;
    };
  }, [id]);

  if (draft)
    return (
      <DraftScreen
        draft={draft}
        template={templates.find((t) => t.id === draft.template.id)}
        back={back}
      />
    );
  return (
    <NewProjectShell title="New project" back={{ href: back, label: "All templates" }}>
      {error ? (
        <Notice tone="error">{error}</Notice>
      ) : draft === null ? (
        <Notice tone="error">There is no such draft in this browser. Drafts are kept in the browser they were started in.</Notice>
      ) : (
        <p className="flex items-center gap-2 text-xs text-ink-48">
          <Spinner className="size-3.5" />
          Opening the draft…
        </p>
      )}
    </NewProjectShell>
  );
}
