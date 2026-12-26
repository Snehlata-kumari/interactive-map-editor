"use client";

import { AuthForm } from "@/components/organisms/account/auth-form";
import { ProfilePart } from "@/components/organisms/account/profile-part";
import { authCall } from "@/lib/auth-fetch";
import { NOTHING } from "@/lib/form-schemas";

export function DeletePart({ email }: { email: string }) {
  return (
    <ProfilePart title="Delete account" description="Removes your account for good and signs you out everywhere.">
      <AuthForm
        action="Email me a link to delete it"
        schema={NOTHING}
        variant="destructive"
        fit
        onSubmit={async () => {
          const { error } = await authCall("delete-user", { callbackURL: "/sign-in?deleted=1" });
          return error ? { error } : { done: `Check ${email} and open the link in this browser.` };
        }}
      >
        <p className="text-muted-foreground">This can&apos;t be undone. We&apos;ll email you a link to confirm.</p>
      </AuthForm>
    </ProfilePart>
  );
}
