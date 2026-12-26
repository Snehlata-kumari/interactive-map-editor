import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LINK } from "@/components/atoms/styles";
import { Notice } from "@/components/molecules/notice";
import { ResetForm } from "@/components/organisms/account/reset-form";
import { AuthShell } from "@/components/templates/auth-shell";
import { accountsConfigured } from "@/lib/server/access";

export const metadata: Metadata = { title: "Set password" };

/** Where the emailed link lands: `?token=`, or `?error=` when it has expired. */
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string; welcome?: string }> }) {
  const { token, welcome } = await searchParams;
  await connection();
  if (!accountsConfigured(process.env)) redirect("/sign-in");
  return (
    <AuthShell
      title={welcome ? "Set your password" : "New password"}
      description="Choose one you don't use anywhere else."
      footer={
        <Link href="/forgot-password" className={LINK}>
          Ask for a new link
        </Link>
      }
    >
      {token ? <ResetForm token={token} /> : <Notice tone="error">This link has expired or was already used.</Notice>}
    </AuthShell>
  );
}
