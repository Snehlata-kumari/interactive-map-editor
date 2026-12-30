import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ServerEditor } from "@/components/templates/editor/server-editor";
import { assetsOnBlob } from "@/lib/server/asset-store";
import { requireUser } from "@/lib/server/gate";
import { findProject } from "@/lib/server/team-projects";

export const metadata: Metadata = { title: "Editor" };

/** The editor on a shared project. Viewers are sent to the read-only view. */
export default async function SharedEditorPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ scene?: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/editor/p/${encodeURIComponent(id)}`, { account: true });
  const found = await findProject(user!, id, "edit");
  if (found instanceof Response) {
    if (found.status === 403) redirect(`/projects/${id}`);
    notFound();
  }
  return <ServerEditor key={id} id={id} uploads={assetsOnBlob() ? "blob" : "site"} project={found.data} version={String(found.version)} sceneId={(await searchParams).scene} />;
}
