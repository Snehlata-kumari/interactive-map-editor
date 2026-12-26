"use client";

import { FormField } from "@/components/molecules/form-field";
import { AuthForm } from "@/components/organisms/account/auth-form";
import { authCall } from "@/lib/auth-fetch";

export function ForgotForm() {
  return (
    <AuthForm
      action="Email me a link"
      onSubmit={async ({ email }) => {
        const { error } = await authCall("request-password-reset", { email, redirectTo: "/reset-password" });
        return error ? { error } : { done: `If ${email} has an account, a link is on its way. It works for one hour.` };
      }}
    >
      <FormField label="Email" name="email" type="email" autoComplete="email" placeholder="name@company.com" required />
    </AuthForm>
  );
}
