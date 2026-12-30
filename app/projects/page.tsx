import type { Metadata } from "next";
import { StorageMode } from "@/components/atoms/storage-mode";
import { DraftList } from "@/components/organisms/new-project/draft-list";
import { ProjectsScreen } from "@/components/organisms/team/projects-screen";
import { NewProjectShell } from "@/components/templates/new-project-shell";
import { assetsOnBlob } from "@/lib/server/asset-store";
import { requireUser } from "@/lib/server/gate";
import { listDrafts } from "@/lib/server/team-drafts";
import { loadTemplates } from "@/lib/templates/registry";

export const metadata: Metadata = { title: "Shared projects" };

export default async function ProjectsPage() {
  const user = await requireUser("/projects", { account: true });
  const templates = await loadTemplates({ registered: true });
  const drafts = (await listDrafts(user!.id)).filter((d) => !d.made);
  return (
    <NewProjectShell narrow title="Shared projects" intro="Saved on the server. Only you and the people you add can open yours." back={{ href: "/editor", label: "Back to the editor" }}>
      <StorageMode mode="server" />
      <DraftList drafts={drafts} templates={templates} />
      <ProjectsScreen templates={templates} uploads={assetsOnBlob() ? "blob" : "site"} isAdmin={user!.role === "admin"} />
    </NewProjectShell>
  );
}
