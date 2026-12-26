"use client";

import { useRouter } from "next/navigation";
import { FormField, FormInput } from "@/components/molecules/form-field";
import { AuthForm } from "@/components/organisms/account/auth-form";
import { ProfilePart } from "@/components/organisms/account/profile-part";
import { authCall } from "@/lib/auth-fetch";
import { NAME, NEW_EMAIL } from "@/lib/form-schemas";
import { MAX_NAME, type Role } from "@/lib/server/access";

export function DetailsPart({ name, email, role, canSendMail }: { name: string; email: string; role: Role; canSendMail: boolean }) {
  const router = useRouter();
  return (
    <ProfilePart title="Your details" description={role === "admin" ? "You are an admin of this editor." : "You are a member of this editor."}>
      <AuthForm
        action="Save name"
        schema={NAME}
        defaultValues={{ name }}
        fit
        onSubmit={async (v) => {
          const { error } = await authCall("update-user", { name: v.name });
          if (error) return { error };
          router.refresh();
          return { done: "Name saved." };
        }}
      >
        <FormInput label="Name" name="name" autoComplete="name" maxLength={MAX_NAME} placeholder="Your full name" required />
        <FormField label="Email" value={email} readOnly />
      </AuthForm>
      {canSendMail && (
        <AuthForm
          action="Change email"
          schema={NEW_EMAIL}
          variant="outline"
          fit
          onSubmit={async ({ newEmail }) => {
            const { error } = await authCall("change-email", { newEmail, callbackURL: "/editor/profile" });
            return error ? { error } : { done: `Check ${email} to approve the change. Then confirm from the new address.` };
          }}
        >
          <FormInput label="New email" name="newEmail" type="email" autoComplete="off" placeholder="name@company.com" required />
        </AuthForm>
      )}
    </ProfilePart>
  );
}
