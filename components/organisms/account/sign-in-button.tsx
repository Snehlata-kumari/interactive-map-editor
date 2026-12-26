"use client";

import { useState } from "react";
import { Button } from "@/components/atoms/button";
import { Spinner } from "@/components/atoms/spinner";
import { Notice } from "@/components/molecules/notice";
import { authCall } from "@/lib/auth-fetch";

/** Off to Google, and back to `next`. */
export function SignInButton({ next }: { next: string }) {
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const handleClick = async () => {
    setBusy(true);
    setError(undefined);
    const { data, error } = await authCall("sign-in/social", { provider: "google", callbackURL: next, errorCallbackURL: "/sign-in" });
    if (data?.url) return window.location.assign(data.url);
    setBusy(false);
    setError(error ?? "Couldn't start signing in. Try again.");
  };

  return (
    <div className="space-y-3">
      <Button type="button" variant="outline" size="lg" className="w-full" onClick={() => void handleClick()} disabled={isBusy} aria-busy={isBusy}>
        {isBusy && <Spinner className="size-4" />}
        Continue with Google
      </Button>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}
