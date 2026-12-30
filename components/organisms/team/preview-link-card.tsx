"use client";

import { useState } from "react";
import { Button } from "@/components/atoms/button";
import { Card, CardDescription, CardTitle } from "@/components/atoms/card";
import { Notice } from "@/components/molecules/notice";
import { answer } from "@/lib/team-client";

/** A private link to the saved draft in the application. The link is shown once, when made. */
export function PreviewLinkCard({ url, until, onChange }: { url: string; until: string | null; onChange: () => Promise<void> }) {
  const [link, setLink] = useState<string>();
  const [error, setError] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);

  const send = async (method: "POST" | "DELETE") => {
    setError(undefined);
    setIsBusy(true);
    try {
      const done = await answer<{ url?: string }>(await fetch(`${url}/preview-links`, { method }), "That");
      setLink(method === "POST" ? done.url : undefined);
      await onChange();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Card className="space-y-3">
      <div className="space-y-1">
        <CardTitle>Preview link</CardTitle>
        <CardDescription>Shows your saved work in the application before you publish it. Anyone with the link can see it, for 7 days.</CardDescription>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      {link && (
        <p className="break-all">
          <a href={link} target="_blank" rel="noreferrer" className="underline select-all">
            {link}
          </a>
          <span className="block text-muted-foreground">Copy it now: it isn&apos;t shown again.</span>
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" disabled={isBusy} onClick={() => void send("POST")}>
          Make a preview link
        </Button>
        {until && (
          <>
            <Button type="button" variant="ghost" size="sm" disabled={isBusy} onClick={() => void send("DELETE")}>
              Stop all links
            </Button>
            <span className="text-muted-foreground">Links work until {new Date(until).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
          </>
        )}
      </div>
    </Card>
  );
}
