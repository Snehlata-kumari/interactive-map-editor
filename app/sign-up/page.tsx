import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LINK } from "@/components/atoms/styles";
import { Notice } from "@/components/molecules/notice";
import { SignUpForm } from "@/components/organisms/account/sign-up-form";
import { AuthShell } from "@/components/templates/auth-shell";
import { accountsConfigured, canSendMail } from "@/lib/server/access";

export const metadata: Metadata = { title: "Create account" };

export default async function SignUpPage() {
  await connection();
  if (!accountsConfigured(process.env)) redirect("/sign-in");
  return (
    <AuthShell
      title="Create your account"
      description="Use your company address, or the one you were invited with."
      footer={
        <Link href="/sign-in" className={LINK}>
          Back to sign in
        </Link>
      }
    >
      {canSendMail(process.env, process.env.NODE_ENV === "development") ? <SignUpForm /> : <Notice tone="warn">This site can&apos;t send email yet. Ask an admin of this editor.</Notice>}
    </AuthShell>
  );
}
