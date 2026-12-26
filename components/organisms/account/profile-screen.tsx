"use client";

import { Button } from "@/components/atoms/button";
import { AuthForm } from "@/components/organisms/account/auth-form";
import { DeletePart } from "@/components/organisms/account/delete-part";
import { DetailsPart } from "@/components/organisms/account/details-part";
import { PasswordPart } from "@/components/organisms/account/password-part";
import { ProfilePart } from "@/components/organisms/account/profile-part";
import { TwoStepPart } from "@/components/organisms/account/two-step-part";
import { authCall } from "@/lib/auth-fetch";
import { NOTHING } from "@/lib/form-schemas";
import type { Role } from "@/lib/server/access";
import { signOut } from "@/lib/use-account";

interface Props {
  name: string;
  email: string;
  role: Role;
  /** False for someone who has only signed in with Google. */
  hasPassword: boolean;
  isTwoStepOn: boolean;
  /** Email changes, password links and deleting the account all go through email. */
  canSendMail: boolean;
}

/** The signed-in person's own account. */
export function ProfileScreen({ name, email, role, hasPassword, isTwoStepOn, canSendMail }: Props) {
  return (
    <div className="space-y-4 text-ink">
      <DetailsPart name={name} email={email} role={role} canSendMail={canSendMail} />
      <PasswordPart email={email} hasPassword={hasPassword} canSendMail={canSendMail} />
      <TwoStepPart isOn={isTwoStepOn} hasPassword={hasPassword} />
      <ProfilePart title="Devices" description="Where you are signed in.">
        <AuthForm
          schema={NOTHING}
          action="Sign out other devices"
          variant="outline"
          fit
          onSubmit={async () => {
            const { error } = await authCall("revoke-other-sessions");
            return error ? { error } : { done: "Signed out everywhere else." };
          }}
        >
          <p>Use this if you signed in on a computer you no longer have.</p>
        </AuthForm>
        <div>
          <Button type="button" variant="link" className="h-auto p-0" onClick={() => void signOut()}>
            Sign out on this device
          </Button>
        </div>
      </ProfilePart>
      {canSendMail && <DeletePart email={email} />}
    </div>
  );
}
