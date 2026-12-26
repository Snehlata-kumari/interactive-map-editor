import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SharedView } from "@/components/organisms/team/shared-view";
import { applyDetails } from "@/lib/plot-details";
import { requireUser } from "@/lib/server/gate";
import { can } from "@/lib/server/project-access";
import { findProject } from "@/lib/server/team-projects";

export const metadata: Metadata = { title: "Project" };

/** A shared project as visitors would see it: what viewers get, and everyone's preview. */
export default async function SharedProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ scene?: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/projects/${encodeURIComponent(id)}`, { account: true });
  const found = await findProject(user!, id, "view");
  if (found instanceof Response) notFound();
  return <SharedView id={id} project={found.data} shown={applyDetails(found.data, found.data.details ?? {})} canEdit={can(found.access, "edit")} sceneId={(await searchParams).scene} />;
}
