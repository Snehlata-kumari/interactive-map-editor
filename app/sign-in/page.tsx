import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LINK } from "@/components/atoms/styles";
import { Notice } from "@/components/molecules/notice";
import { SignInButton } from "@/components/organisms/account/sign-in-button";
import { SignInForm } from "@/components/organisms/account/sign-in-form";
import { AuthShell } from "@/components/templates/auth-shell";
import { accountsConfigured, canSendMail, googleConfigured, safeNext } from "@/lib/server/access";
import { signedIn } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Sign in" };

/** Messages for `?error=`; anything else from the sign-in library means "not allowed". */
const ERRORS: Record<string, string> = {
  disabled: "This account has been disabled. Ask an admin of this editor.",
  token_expired: "That link has expired. Sign in to get a new one.",
  invalid_token: "That link doesn't work any more. Sign in to get a new one.",
  account_not_linked: "Confirm this address first: use “Forgot password?”, then try again.",
};
const NOT_ALLOWED = "That account can't sign in here. Ask an admin of this editor to invite your address.";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; reset?: string; deleted?: string }> }) {
  const { next, error, reset, deleted } = await searchParams;
  await connection();
  const isConfigured = accountsConfigured(process.env);
  const user = isConfigured ? await signedIn(await headers()) : null;
  if (user && !user.disabled) redirect(safeNext(next));
  if (!isConfigured)
    return (
      <AuthShell title="Sign in">
        <p className="text-ink-80">
          Sign-in isn&apos;t set up on this site.{" "}
          <Link href="/editor" className={LINK}>
            Open the editor
          </Link>
        </p>
      </AuthShell>
    );
  const hasMail = canSendMail(process.env, process.env.NODE_ENV === "development");
  return (
    <AuthShell
      title="Sign in"
      description="Open your maps and the ones your team shared with you."
      footer={
        hasMail && (
          <>
            New here?{" "}
            <Link href="/sign-up" className={LINK}>
              Create an account
            </Link>
          </>
        )
      }
    >
      {error && <Notice tone="error">{ERRORS[error.toLowerCase()] ?? NOT_ALLOWED}</Notice>}
      {reset && <Notice tone="success">Password saved. Sign in with it.</Notice>}
      {deleted && <Notice tone="success">Your account has been deleted.</Notice>}
      <SignInForm next={safeNext(next)}>
        {googleConfigured(process.env) && (
          <>
            <div className="flex items-center gap-3 text-muted-foreground" aria-hidden>
              <span className="h-px flex-1 bg-border" />
              or
              <span className="h-px flex-1 bg-border" />
            </div>
            <SignInButton next={safeNext(next)} />
          </>
        )}
      </SignInForm>
    </AuthShell>
  );
}
