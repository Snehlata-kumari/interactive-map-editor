import type { Metadata } from "next";
import { ProjectsScreen } from "@/components/organisms/team/projects-screen";
import { NewProjectShell } from "@/components/templates/new-project-shell";
import { requireUser } from "@/lib/server/gate";

export const metadata: Metadata = { title: "Shared projects" };

export default async function ProjectsPage() {
  await requireUser("/projects", { account: true });
  return (
    <NewProjectShell narrow title="Shared projects" intro="Saved on the server. Only you and the people you add can open yours." back={{ href: "/editor", label: "Back to the editor" }}>
      <ProjectsScreen />
    </NewProjectShell>
  );
}
