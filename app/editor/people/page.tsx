import type { Metadata } from "next";
import { PeopleScreen } from "@/components/organisms/account/people-screen";
import { NewProjectShell } from "@/components/templates/new-project-shell";
import { requireUser } from "@/lib/server/gate";

export const metadata: Metadata = { title: "People" };

export default async function PeoplePage() {
  const user = await requireUser("/editor/people", { admin: true });
  return (
    <NewProjectShell narrow title="People" intro="Who can sign in to the editor." back={{ href: "/editor", label: "Back to the editor" }}>
      <PeopleScreen me={user!.id} />
    </NewProjectShell>
  );
}
