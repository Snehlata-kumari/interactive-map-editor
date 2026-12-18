"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { editorStorage, listDrafts } from "@/lib/browser-store";
import { draftHref } from "@/lib/draft-client";
import type { Draft } from "@/lib/draft";
import type { ContractTemplate } from "@/lib/templates/manifest";
import { SURFACE } from "@/components/atoms/styles";
import { DeleteDraft } from "./draft-actions";

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Drafts of new projects to go back to: name, template, last saved. In
 *  `npm run dev` the page gives them (data/drafts/); in the browser they're read here. */
export function DraftList({ drafts: given, templates }: { drafts: Draft[]; templates: ContractTemplate[] }) {
  const [stored, setStored] = useState<Draft[]>();
  const reload = useCallback(() => {
    listDrafts().then(setStored, () => setStored([]));
  }, []);
  useEffect(() => {
    if (editorStorage() === "browser") reload();
  }, [reload]);
  const drafts = stored ?? given;
  if (!drafts.length) return null;
  const nameOf = (d: Draft) => {
    const t = templates.find((x) => x.id === d.template.id);
    const nameField = t?.project?.find((f) => f.target === "name") ?? t?.project?.[0];
    const v = nameField ? d.values[nameField.id] : undefined;
    return typeof v === "string" && v ? v : "Untitled project";
  };
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold text-ink">Continue a draft</h2>
      <ul className={`${SURFACE} divide-y divide-hairline`}>
        {drafts.map((d) => (
          <li key={d.id} className="flex items-center gap-3 px-4 py-2 text-xs">
            <Link href={draftHref(`/editor/drafts/${d.id}`)} className="min-w-0 flex-1 truncate font-medium text-action hover:underline">
              {nameOf(d)}
            </Link>
            <span className="text-ink-48">{templates.find((t) => t.id === d.template.id)?.name ?? d.template.id}</span>
            <span className="text-ink-48">{d.entities.length} items · {d.files.length} files</span>
            <span className="text-ink-48">saved {when(d.updated)}</span>
            <DeleteDraft id={d.id} name={nameOf(d)} onDeleted={stored ? reload : undefined} />
          </li>
        ))}
      </ul>
    </section>
  );
}
