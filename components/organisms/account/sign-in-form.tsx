"use client";

import Link from "next/link";
import { useState } from "react";
import { LINK } from "@/components/atoms/styles";
import { FormInput } from "@/components/molecules/form-field";
import { AuthForm } from "@/components/organisms/account/auth-form";
import { CodeStep } from "@/components/organisms/account/code-step";
import { authCall } from "@/lib/auth-fetch";
import { SIGN_IN } from "@/lib/form-schemas";

/** `children`: the other ways in, shown only before the code step. */
export function SignInForm({ next, children }: { next: string; children?: React.ReactNode }) {
  const [needsCode, setNeedsCode] = useState(false);
  // A full load: the new session cookie is used from the first request.
  const leave = () => window.location.assign(next);
  if (needsCode) return <CodeStep onDone={leave} />;
  return (
    <>
      <AuthForm
        action="Sign in"
        schema={SIGN_IN}
        onSubmit={async ({ email, password }) => {
          const { data, error } = await authCall("sign-in/email", { email, password });
          if (error) return { error };
          if (data?.twoFactorRedirect) return setNeedsCode(true);
          leave();
        }}
      >
        <FormInput label="Email" name="email" type="email" autoComplete="email" placeholder="name@company.com" required />
        <FormInput label="Password" name="password" type="password" autoComplete="current-password" placeholder="Enter your password" required />
        <p className="-mt-1 text-right">
          <Link href="/forgot-password" className={LINK}>
            Forgot password?
          </Link>
        </p>
      </AuthForm>
      {children}
    </>
  );
}
