import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublishScreen } from "@/components/organisms/team/publish-screen";
import { NewProjectShell } from "@/components/templates/new-project-shell";
import { requireUser } from "@/lib/server/gate";
import { can } from "@/lib/server/project-access";
import { findProject } from "@/lib/server/team-projects";

export const metadata: Metadata = { title: "Publish" };

export default async function PublishPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/projects/${encodeURIComponent(id)}/publish`, { account: true });
  const found = await findProject(user!, id, "view");
  if (found instanceof Response) notFound();
  return (
    <NewProjectShell narrow title={found.title} intro="What your application shows." back={{ href: "/projects", label: "All projects" }}>
      <PublishScreen id={id} canEdit={can(found.access, "edit")} />
    </NewProjectShell>
  );
}
