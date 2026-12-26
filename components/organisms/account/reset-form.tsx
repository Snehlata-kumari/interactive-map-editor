"use client";

import { useRouter } from "next/navigation";
import { FormField } from "@/components/molecules/form-field";
import { AuthForm } from "@/components/organisms/account/auth-form";
import { authCall } from "@/lib/auth-fetch";
import { MIN_PASSWORD } from "@/lib/server/access";

export function ResetForm({ token }: { token: string }) {
  const router = useRouter();
  return (
    <AuthForm
      action="Save password"
      onSubmit={async ({ password, again }) => {
        if (password !== again) return { error: "The two passwords don't match." };
        const { error } = await authCall("reset-password", { newPassword: password, token });
        if (error) return { error };
        router.push("/sign-in?reset=1");
      }}
    >
      <FormField label="New password" name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD} placeholder="Create a password" required hint={`At least ${MIN_PASSWORD} characters`} />
      <FormField label="New password again" name="again" type="password" autoComplete="new-password" placeholder="Repeat the password" required />
    </AuthForm>
  );
}
