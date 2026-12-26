"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { Button } from "@/components/atoms/button";
import { Card, CardDescription, CardTitle } from "@/components/atoms/card";
import { MapLoader } from "@/components/atoms/map-loader";
import { Spinner } from "@/components/atoms/spinner";
import { ConfirmButton } from "@/components/molecules/confirm-button";
import { FormInput } from "@/components/molecules/form-field";
import { Notice } from "@/components/molecules/notice";
import { PUBLISH } from "@/lib/form-schemas";
import type { PublishState, Version } from "@/lib/server/team-publish";
import { answer } from "@/lib/team-client";
import { PreviewLinkCard } from "./preview-link-card";
import { VersionList } from "./version-list";

type State = PublishState & { address: string | null; url: string | null };
const TEXT_BUTTON = "h-7 cursor-pointer rounded-md px-2 font-medium text-muted-foreground hover:text-destructive disabled:cursor-default disabled:opacity-50";
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const headline = ({ live, hasChanges }: State) => {
  if (!live) return "Not published";
  return `Version ${live.number} is published${hasChanges ? " · you have saved changes since" : ""}`;
};

/** A server project's publishing: what visitors get, preview links and earlier versions. */
export function PublishScreen({ id, canEdit }: { id: string; canEdit: boolean }) {
  const url = `/api/team/projects/${id}`;
  const [state, setState] = useState<State>();
  const [history, setHistory] = useState<Version[]>([]);
  const [error, setError] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);
  const form = useForm({ mode: "onTouched", resolver: yupResolver(PUBLISH), defaultValues: { slug: "", note: "" } });

  const load = useCallback(async () => {
    try {
      const [now, past] = await Promise.all([fetch(`${url}/publish`), fetch(`${url}/versions`)]);
      setState(await answer<State>(now, "Loading"));
      setHistory((await answer<{ versions: Version[] }>(past, "Loading")).versions);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [url]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetched once on opening
    void load();
  }, [load]);

  const send = async (to: string, init: RequestInit) => {
    setError(undefined);
    setIsBusy(true);
    try {
      await answer(await fetch(`${url}/${to}`, init), "That");
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      await load();
      setIsBusy(false);
    }
  };

  const handlePublish = form.handleSubmit(async ({ slug, note }) => {
    const done = await send("publish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ note, ...(slug && { slug }) }) });
    if (done) form.reset({ slug: "", note: "" });
  });

  if (!state) return error ? <Notice tone="error">{error}</Notice> : <MapLoader label="Loading…" />;
  return (
    <div className="space-y-4 text-ink">
      {error && <Notice tone="error">{error}</Notice>}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle>{headline(state)}</CardTitle>
            <CardDescription>{state.live ? `Published ${when(state.live.publishedAt)}. Saving doesn't change it; publishing does.` : "Your application shows nothing until you publish."}</CardDescription>
          </div>
          {state.live && canEdit && (
            <ConfirmButton label="Unpublish" confirmText="Stop showing it?" className={TEXT_BUTTON} disabled={isBusy} onConfirm={() => void send("publish", { method: "DELETE" })}>
              Unpublish
            </ConfirmButton>
          )}
        </div>
        {state.live && (
          <p className="break-all text-muted-foreground">
            Your application reads <code className="select-all">{state.address}</code>
            {state.url && (
              <>
                {" · "}
                <a href={state.url} target="_blank" rel="noreferrer" className="underline">
                  Open it there
                </a>
              </>
            )}
          </p>
        )}
        {canEdit && (
          <FormProvider {...form}>
            <form onSubmit={handlePublish} noValidate className="flex flex-wrap items-start gap-2 border-t border-border pt-3">
              {!state.slug && (
                <div className="w-56">
                  <FormInput label="Address" name="slug" maxLength={80} placeholder={state.suggestedSlug} />
                </div>
              )}
              <div className="min-w-48 flex-1">
                <FormInput label="What changed (optional)" name="note" maxLength={500} />
              </div>
              <Button type="submit" className="mt-4.5" disabled={isBusy}>
                {isBusy && <Spinner className="size-3.5" />}
                {state.live ? "Publish changes" : "Publish"}
              </Button>
              {!state.slug && <p className="basis-full text-muted-foreground">The address is chosen once. Left empty, it is {state.suggestedSlug}.</p>}
            </form>
          </FormProvider>
        )}
      </Card>
      <p>
        <Link href={`/projects/${id}/units`} className="underline">
          Change status, price and area
        </Link>{" "}
        <span className="text-muted-foreground">without publishing.</span>
      </p>
      {canEdit && <PreviewLinkCard url={url} until={state.previewUntil} onChange={load} />}
      <VersionList versions={history} canEdit={canEdit} isBusy={isBusy} onRestore={(n) => void send(`versions/${n}/restore`, { method: "POST" })} />
    </div>
  );
}
