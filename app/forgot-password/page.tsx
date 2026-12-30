import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LINK } from "@/components/atoms/styles";
import { Notice } from "@/components/molecules/notice";
import { ForgotForm } from "@/components/organisms/account/forgot-form";
import { AuthShell } from "@/components/templates/auth-shell";
import { accountsConfigured, canSendMail } from "@/lib/server/access";

export const metadata: Metadata = { title: "Forgot password" };

export default async function ForgotPasswordPage() {
  await connection();
  if (!accountsConfigured(process.env)) redirect("/sign-in");
  return (
    <AuthShell
      title="Forgot password"
      description="We'll email you a link to choose a new one."
      footer={
        <Link href="/sign-in" className={LINK}>
          Back to sign in
        </Link>
      }
    >
      {canSendMail(process.env, process.env.NODE_ENV === "development") ? <ForgotForm /> : <Notice tone="warn">This site can&apos;t send email yet. Ask an admin of this editor.</Notice>}
    </AuthShell>
  );
}
