"use client";

import { FormField } from "@/components/molecules/form-field";
import { AuthForm } from "@/components/organisms/account/auth-form";
import { authCall } from "@/lib/auth-fetch";
import { MAX_NAME } from "@/lib/server/access";

/** No password here: it is chosen from the emailed link, so only the owner of the address can. */
export function SignUpForm() {
  return (
    <AuthForm
      action="Create account"
      onSubmit={async ({ name, email }) => {
        const created = await authCall("sign-up/email", { name: name.trim(), email });
        if (created.error) return { error: created.error };
        const sent = await authCall("request-password-reset", { email, redirectTo: "/reset-password?welcome=1" });
        return sent.error ? { error: sent.error } : { done: `Check ${email} and open the link to set your password.` };
      }}
    >
      <FormField label="Your name" name="name" autoComplete="name" maxLength={MAX_NAME} placeholder="Your full name" required />
      <FormField label="Email" name="email" type="email" autoComplete="email" placeholder="name@company.com" required />
    </AuthForm>
  );
}
