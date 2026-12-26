"use client";

import { Checkbox } from "@/components/atoms/checkbox";
import { useState } from "react";
import { LINK } from "@/components/atoms/styles";
import { FormField } from "@/components/molecules/form-field";
import { AuthForm } from "@/components/organisms/account/auth-form";
import { authCall } from "@/lib/auth-fetch";

/** The second step of signing in: a code from the authenticator app, or a backup code. */
export function CodeStep({ onDone }: { onDone: () => void }) {
  const [isBackup, setBackup] = useState(false);
  return (
    <>
      <AuthForm
        key={String(isBackup)}
        action="Verify"
        onSubmit={async ({ code, trust }) => {
          const { error } = await authCall(isBackup ? "two-factor/verify-backup-code" : "two-factor/verify-totp", { code: code.trim(), trustDevice: trust === "on" });
          if (error) return { error };
          onDone();
        }}
      >
        <FormField
          label={isBackup ? "Backup code" : "Code from your authenticator app"}
          name="code"
          autoComplete="one-time-code"
          placeholder={isBackup ? "Enter a backup code" : "6-digit code"}
          inputMode={isBackup ? "text" : "numeric"}
          required
          autoFocus
        />
        <label className="flex items-center gap-2">
          <Checkbox name="trust" /> Don&apos;t ask on this computer for 30 days
        </label>
      </AuthForm>
      <button type="button" className={LINK} onClick={() => setBackup(!isBackup)}>
        {isBackup ? "Use the authenticator app" : "Use a backup code"}
      </button>
    </>
  );
}
