"use client";

import { Checkbox } from "@/components/atoms/checkbox";
import { useState } from "react";
import { Controller } from "react-hook-form";
import { LINK } from "@/components/atoms/styles";
import { FormInput } from "@/components/molecules/form-field";
import { AuthForm } from "@/components/organisms/account/auth-form";
import { authCall } from "@/lib/auth-fetch";
import { BACKUP_CODE, SIGN_IN_CODE } from "@/lib/form-schemas";

/** The second step of signing in: a code from the authenticator app, or a backup code. */
export function CodeStep({ onDone }: { onDone: () => void }) {
  const [isBackup, setBackup] = useState(false);
  return (
    <>
      <AuthForm
        key={String(isBackup)}
        action="Verify"
        schema={isBackup ? BACKUP_CODE : SIGN_IN_CODE}
        defaultValues={{ code: "", trust: false }}
        onSubmit={async ({ code, trust }) => {
          const { error } = await authCall(isBackup ? "two-factor/verify-backup-code" : "two-factor/verify-totp", { code, trustDevice: trust });
          if (error) return { error };
          onDone();
        }}
      >
        <FormInput
          label={isBackup ? "Backup code" : "Code from your authenticator app"}
          name="code"
          autoComplete="one-time-code"
          placeholder={isBackup ? "Enter a backup code" : "6-digit code"}
          inputMode={isBackup ? "text" : "numeric"}
          required
          autoFocus
        />
        <label className="flex items-center gap-2">
          <Controller name="trust" render={({ field }) => <Checkbox checked={field.value} onCheckedChange={(isOn) => field.onChange(isOn === true)} />} /> Don&apos;t ask on this computer for 30 days
        </label>
      </AuthForm>
      <button type="button" className={LINK} onClick={() => setBackup(!isBackup)}>
        {isBackup ? "Use the authenticator app" : "Use a backup code"}
      </button>
    </>
  );
}
