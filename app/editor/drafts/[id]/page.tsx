import type { Metadata } from "next";
import { requireUser } from "@/lib/server/gate";
import { notFound } from "next/navigation";
import { draftStore } from "@/lib/store/draft-store";
import { loadTemplate, loadTemplates } from "@/lib/templates/registry";
import { storageFor } from "@/lib/browser-store";
import { StorageMode } from "@/components/atoms/storage-mode";
import { BrowserDraft } from "@/components/templates/browser-draft";
import { DraftScreen } from "@/components/templates/draft-screen";

export const metadata: Metadata = { title: "New project" };
export const dynamic = "force-dynamic";

/** A draft of a new project: the form generated from its template. In `npm run dev`
 *  a file (data/drafts/); on a deployed site (or with `?browser`) kept in the browser. */
export default async function DraftPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ browser?: string }> }) {
  const { id } = await params;
  await requireUser(`/editor/drafts/${id}`);
  if (storageFor((await searchParams).browser) === "browser") return <BrowserDraft id={id} templates={await loadTemplates()} />;
  const draft = await draftStore.get(id);
  if (!draft) notFound();
  return (
    <>
      <StorageMode mode="files" />
      <DraftScreen draft={draft} template={(await loadTemplate(draft.template.id)) ?? undefined} back="/editor/new" />
    </>
  );
}
