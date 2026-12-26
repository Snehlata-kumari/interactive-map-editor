import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ProfileScreen } from "@/components/organisms/account/profile-screen";
import { NewProjectShell } from "@/components/templates/new-project-shell";
import { canSendMail } from "@/lib/server/access";
import { auth } from "@/lib/server/auth";
import { requireUser } from "@/lib/server/gate";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUser("/editor/profile");
  if (!user) redirect("/editor"); // no sign-in on this site
  const request = { headers: await headers() };
  const [accounts, session] = await Promise.all([auth().api.listUserAccounts(request), auth().api.getSession(request)]);
  return (
    <NewProjectShell narrow title="Profile" intro="Your account on this editor." back={{ href: "/editor", label: "Back to the editor" }}>
      <ProfileScreen
        name={user.name}
        email={user.email}
        role={user.role}
        hasPassword={accounts.some((a) => a.providerId === "credential")}
        isTwoStepOn={!!session?.user.twoFactorEnabled}
        canSendMail={canSendMail(process.env, process.env.NODE_ENV === "development")}
      />
    </NewProjectShell>
  );
}
