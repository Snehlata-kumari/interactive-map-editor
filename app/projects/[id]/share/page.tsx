import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShareScreen } from "@/components/organisms/team/share-screen";
import { NewProjectShell } from "@/components/templates/new-project-shell";
import { requireUser } from "@/lib/server/gate";
import { can } from "@/lib/server/project-access";
import { findProject } from "@/lib/server/team-projects";

export const metadata: Metadata = { title: "Share" };

export default async function SharePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/projects/${encodeURIComponent(id)}/share`, { account: true });
  const found = await findProject(user!, id, "view");
  if (found instanceof Response) notFound();
  return (
    <NewProjectShell narrow title={found.title} intro="Who can open this project." back={{ href: "/projects", label: "All projects" }}>
      <ShareScreen id={id} me={user!.email} canManage={can(found.access, "manage")} />
    </NewProjectShell>
  );
}
