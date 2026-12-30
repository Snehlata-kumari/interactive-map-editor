"use client";

import { useRouter } from "next/navigation";
import { FormField, FormInput } from "@/components/molecules/form-field";
import { AuthForm } from "@/components/organisms/account/auth-form";
import { ProfilePart } from "@/components/organisms/account/profile-part";
import { authCall } from "@/lib/auth-fetch";
import { NAME } from "@/lib/form-schemas";
import { MAX_NAME, type Role } from "@/lib/server/access";

export function DetailsPart({ name, email, role }: { name: string; email: string; role: Role }) {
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
    </ProfilePart>
  );
}
