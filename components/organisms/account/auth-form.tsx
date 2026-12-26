"use client";

import { useState } from "react";
import { Button } from "@/components/atoms/button";
import { Spinner } from "@/components/atoms/spinner";
import { Notice } from "@/components/molecules/notice";

/**
 * The fields, one button and what came of it. `onSubmit` gets the fields by name
 * and answers with what to say, or nothing when it leaves the page.
 */
export function AuthForm({ action, variant, fit, onSubmit, children }: {
  action: string;
  /** The button's look: the screen's main action is the solid default. */
  variant?: "outline" | "destructive";
  /** A button as wide as its words (settings); else the full width. */
  fit?: boolean;
  onSubmit: (values: Record<string, string>) => Promise<{ error?: string; done?: string } | void>;
  children: React.ReactNode;
}) {
  const [isBusy, setBusy] = useState(false);
  const [result, setResult] = useState<{ error?: string; done?: string }>({});

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setResult({});
    const answer = await onSubmit(Object.fromEntries(new FormData(form)) as Record<string, string>);
    if (!answer) return; // on the way to another page: stay busy
    setBusy(false);
    setResult(answer);
    if (answer.done) form.querySelectorAll<HTMLInputElement>("input[type=password]").forEach((i) => (i.value = ""));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {children}
      {result.error && <Notice tone="error">{result.error}</Notice>}
      {result.done && <Notice tone="success">{result.done}</Notice>}
      <div className={fit ? "flex" : "grid"}>
        <Button type="submit" variant={variant} size={fit ? "default" : "lg"} disabled={isBusy} aria-busy={isBusy}>
          {isBusy && <Spinner className="size-4" />}
          {action}
        </Button>
      </div>
    </form>
  );
}
