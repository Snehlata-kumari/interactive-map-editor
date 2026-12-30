"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { toDataURL } from "qrcode";
import { useState } from "react";
import { FormInput } from "@/components/molecules/form-field";
import { AuthForm } from "@/components/organisms/account/auth-form";
import { ProfilePart } from "@/components/organisms/account/profile-part";
import { authCall } from "@/lib/auth-fetch";
import { CODE, PASSWORD_ONLY } from "@/lib/form-schemas";

interface Setup {
  qr: string;
  secret: string;
  backupCodes: string[];
}

function BackupCodes({ codes }: { codes: string[] }) {
  return (
    <div className="space-y-1">
      <p>Keep these backup codes somewhere safe. Each works once if you lose your phone, and they aren&apos;t shown again.</p>
      <ul className="grid grid-cols-2 gap-x-4 rounded-md bg-muted p-3 font-mono text-xs">
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
    </div>
  );
}

const PasswordField = () => <FormInput label="Your password" name="password" type="password" autoComplete="current-password" placeholder="Enter your password" required />;

/** Two-step sign-in: a code from an authenticator app after the password. */
export function TwoStepPart({ isOn, hasPassword }: { isOn: boolean; hasPassword: boolean }) {
  const router = useRouter();
  const [setup, setSetup] = useState<Setup>();
  const [newCodes, setNewCodes] = useState<string[]>();

  const start = async ({ password }: { password: string }) => {
    const { data, error } = await authCall("two-factor/enable", { password });
    if (!data?.totpURI) return { error: error ?? "That didn't work. Try again." };
    setSetup({ qr: await toDataURL(data.totpURI, { margin: 1 }), secret: new URL(data.totpURI).searchParams.get("secret") ?? "", backupCodes: data.backupCodes ?? [] });
    return {};
  };

  const confirm = async ({ code }: { code: string }) => {
    const { error } = await authCall("two-factor/verify-totp", { code });
    if (error) return { error };
    setSetup(undefined);
    router.refresh();
    return {};
  };

  let body;
  if (!hasPassword) body = <p className="text-muted-foreground">Set a password first. Signing in with Google uses your Google account&apos;s own protection.</p>;
  else if (setup)
    body = (
      <>
        <p>Scan this with an authenticator app, then enter the code it shows.</p>
        <Image src={setup.qr} alt="QR code for your authenticator app" width={176} height={176} unoptimized className="mx-auto" />
        <p className="break-all text-muted-foreground">Can&apos;t scan? Enter this key: {setup.secret}</p>
        <BackupCodes codes={setup.backupCodes} />
        <AuthForm key="confirm" variant="outline" fit action="Turn on" schema={CODE} onSubmit={confirm}>
          <FormInput label="Code" name="code" inputMode="numeric" autoComplete="one-time-code" placeholder="6-digit code" required />
        </AuthForm>
      </>
    );
  else if (isOn)
    body = (
      <>
        <p>Two-step sign-in is on.</p>
        {newCodes && <BackupCodes codes={newCodes} />}
        <AuthForm
          key="codes"
          variant="outline"
          fit
          action="Make new backup codes"
          schema={PASSWORD_ONLY}
          onSubmit={async ({ password }) => {
            const { data, error } = await authCall("two-factor/generate-backup-codes", { password });
            if (error) return { error };
            setNewCodes(data?.backupCodes);
            return {};
          }}
        >
          <PasswordField />
        </AuthForm>
        <AuthForm
          key="off"
          variant="outline"
          fit
          action="Turn off"
          schema={PASSWORD_ONLY}
          onSubmit={async ({ password }) => {
            const { error } = await authCall("two-factor/disable", { password });
            if (error) return { error };
            setNewCodes(undefined);
            router.refresh();
            return {};
          }}
        >
          <PasswordField />
        </AuthForm>
      </>
    );
  else
    body = (
      <AuthForm key="start" variant="outline" fit action="Set up" schema={PASSWORD_ONLY} onSubmit={start}>
        <PasswordField />
      </AuthForm>
    );
  return <ProfilePart title="Two-step sign-in" description="Ask for a code from your phone as well as your password.">{body}</ProfilePart>;
}
