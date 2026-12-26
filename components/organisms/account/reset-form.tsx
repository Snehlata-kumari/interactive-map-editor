"use client";

import { useRouter } from "next/navigation";
import { FormInput } from "@/components/molecules/form-field";
import { PasswordRules } from "@/components/molecules/password-rules";
import { AuthForm } from "@/components/organisms/account/auth-form";
import { authCall } from "@/lib/auth-fetch";
import { NEW_PASSWORD } from "@/lib/form-schemas";

export function ResetForm({ token }: { token: string }) {
  const router = useRouter();
  return (
    <AuthForm
      action="Save password"
      schema={NEW_PASSWORD}
      onSubmit={async ({ password }) => {
        const { error } = await authCall("reset-password", { newPassword: password, token });
        if (error) return { error };
        router.push("/sign-in?reset=1");
      }}
    >
      <FormInput label="New password" name="password" type="password" autoComplete="new-password" placeholder="Create a password" required autoFocus />
      <PasswordRules name="password" />
      <FormInput label="New password again" name="again" type="password" autoComplete="new-password" placeholder="Repeat the password" required />
    </AuthForm>
  );
}
