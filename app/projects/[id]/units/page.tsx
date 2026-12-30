import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ApiKeysCard } from "@/components/organisms/team/api-keys-card";
import { UnitsScreen } from "@/components/organisms/team/units-screen";
import { NewProjectShell } from "@/components/templates/new-project-shell";
import { requireUser } from "@/lib/server/gate";
import { can } from "@/lib/server/project-access";
import { findProject } from "@/lib/server/team-projects";

export const metadata: Metadata = { title: "Units" };

export default async function UnitsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/projects/${encodeURIComponent(id)}/units`, { account: true });
  const found = await findProject(user!, id, "view");
  if (found instanceof Response) notFound();
  return (
    <NewProjectShell narrow title={found.title} intro="Status, price and area. A change shows in your application at once, without publishing." back={{ href: "/projects", label: "All projects" }}>
      <UnitsScreen id={id} canEdit={can(found.access, "edit")} search={(await searchParams).q ?? ""} />
      {can(found.access, "manage") && <ApiKeysCard id={id} />}
    </NewProjectShell>
  );
}
