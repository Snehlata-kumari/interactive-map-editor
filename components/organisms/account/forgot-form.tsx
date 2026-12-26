"use client";

import { FormInput } from "@/components/molecules/form-field";
import { AuthForm } from "@/components/organisms/account/auth-form";
import { authCall } from "@/lib/auth-fetch";
import { FORGOT } from "@/lib/form-schemas";

export function ForgotForm() {
  return (
    <AuthForm
      action="Email me a link"
      schema={FORGOT}
      onSubmit={async ({ email }) => {
        const { error } = await authCall("request-password-reset", { email, redirectTo: "/reset-password" });
        return error ? { error } : { done: `If ${email} has an account, a link is on its way. It works for one hour.` };
      }}
    >
      <FormInput label="Email" name="email" type="email" autoComplete="email" placeholder="name@company.com" required />
    </AuthForm>
  );
}
