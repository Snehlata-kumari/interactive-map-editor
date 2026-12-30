"use client";

import { setServerProject } from "@/lib/browser-store";
import type { Draft } from "@/lib/draft";
import type { ContractTemplate } from "@/lib/templates/manifest";
import { DraftScreen } from "./draft-screen";

/** A draft kept on the server (/projects/drafts/<id>): the same form, saving there.
 *  `uploads`: where its large files go. */
export function ServerDraft({ draft, template, uploads }: { draft: Draft; template: ContractTemplate | undefined; uploads: "site" | "blob" }) {
  setServerProject({ id: "", uploads });
  return <DraftScreen draft={draft} template={template} back="/projects" />;
}
