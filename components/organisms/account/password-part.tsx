"use client";

import { FormInput } from "@/components/molecules/form-field";
import { PasswordRules } from "@/components/molecules/password-rules";
import { AuthForm } from "@/components/organisms/account/auth-form";
import { ProfilePart } from "@/components/organisms/account/profile-part";
import { authCall } from "@/lib/auth-fetch";
import { CHANGE_PASSWORD, NOTHING } from "@/lib/form-schemas";

export function PasswordPart({ email, hasPassword, canSendMail }: { email: string; hasPassword: boolean; canSendMail: boolean }) {
  return (
    <ProfilePart title="Password" description="Changing it signs out your other devices.">
      {hasPassword ? (
        <AuthForm
          action="Change password"
          schema={CHANGE_PASSWORD}
          variant="outline"
          fit
          onSubmit={async ({ current, password }) => {
            const { error } = await authCall("change-password", { currentPassword: current, newPassword: password, revokeOtherSessions: true });
            return error ? { error } : { done: "Password changed. Other devices were signed out." };
          }}
        >
          <FormInput label="Current password" name="current" type="password" autoComplete="current-password" placeholder="Enter your current password" required />
          <FormInput label="New password" name="password" type="password" autoComplete="new-password" placeholder="Create a new password" required />
          <PasswordRules name="password" />
          <FormInput label="New password again" name="again" type="password" autoComplete="new-password" placeholder="Repeat the new password" required />
        </AuthForm>
      ) : canSendMail ? (
        <AuthForm
          action="Email me a link to set one"
          schema={NOTHING}
          variant="outline"
          fit
          onSubmit={async () => {
            const { error } = await authCall("request-password-reset", { email, redirectTo: "/reset-password" });
            return error ? { error } : { done: `Check ${email}.` };
          }}
        >
          <p className="text-muted-foreground">You sign in with Google. A password lets you sign in without it.</p>
        </AuthForm>
      ) : (
        <p className="text-muted-foreground">You sign in with Google.</p>
      )}
    </ProfilePart>
  );
}
