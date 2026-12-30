import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ServerDraft } from "@/components/templates/server-draft";
import { assetsOnBlob } from "@/lib/server/asset-store";
import { requireUser } from "@/lib/server/gate";
import { findDraft } from "@/lib/server/team-drafts";
import { loadTemplate } from "@/lib/templates/registry";

export const metadata: Metadata = { title: "New project" };

/** A draft of a new server project: the form generated from its template. */
export default async function ServerDraftPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/projects/drafts/${encodeURIComponent(id)}`, { account: true });
  const draft = await findDraft(user!.id, id);
  if (!draft) notFound();
  return <ServerDraft draft={draft} template={(await loadTemplate(draft.template.id)) ?? undefined} uploads={assetsOnBlob() ? "blob" : "site"} />;
}
