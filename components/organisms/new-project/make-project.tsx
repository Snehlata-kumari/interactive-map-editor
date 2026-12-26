"use client";

import { FolderOpen, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Draft } from "@/lib/draft";
import { editorStorage } from "@/lib/browser-store";
import { draftHref, makeFromDraft, openMadeProject } from "@/lib/draft-client";
import type { ContractTemplate } from "@/lib/templates/manifest";
import { HINT, PRIMARY_BUTTON } from "@/components/atoms/styles";
import { Spinner } from "@/components/atoms/spinner";
import { Notice } from "@/components/molecules/notice";

/**
 * Making the project from the draft, once nothing is missing: saves pending
 * changes, then (lib/draft-client.ts) the server copies the files into the
 * project's own folder and writes its file (data/projects/<slug>/) — or, on a
 * deployed site, it is made in this browser and joins its project list. Then:
 * what's left to do in the editor, and opening it there (the open project is
 * filed away first, as when switching projects).
 */
export function MakeProject({ template, draft, ready, beforeMake, onMade }: {
  template: ContractTemplate;
  draft: Draft;
  ready: boolean;
  beforeMake: () => Promise<void>;
  onMade: (made: NonNullable<Draft["made"]>, updated: string) => void;
}) {
  const inBrowser = editorStorage() === "browser";
  const onServer = editorStorage() === "server";
  const router = useRouter();
  const [busy, setBusy] = useState<"make" | "open">();
  const [errors, setErrors] = useState<string[]>([]);
  const [notes, setNotes] = useState<string[]>([]);

  const make = async () => {
    setBusy("make");
    setErrors([]);
    try {
      await beforeMake();
      const made = await makeFromDraft(template, draft.id);
      setNotes(made.notes);
      onMade({ slug: made.slug, at: new Date().toISOString() }, made.updated);
    } catch (e) {
      setErrors((e as Error).message.split("\n"));
    } finally {
      setBusy(undefined);
    }
  };

  const open = async () => {
    if (!draft.made) return;
    setBusy("open");
    try {
      await openMadeProject(draft.made.slug);
      router.push(onServer ? `/editor/p/${draft.made.slug}` : draftHref("/editor"));
    } catch (e) {
      setErrors([(e as Error).message]);
      setBusy(undefined);
    }
  };

  if (draft.made)
    return (
      <div className="space-y-2">
        <Notice tone="success">
          {onServer ? (
            "Made, and in your projects."
          ) : (
            <>
              Made as <strong>{draft.made.slug}</strong> ({inBrowser ? "in this browser's project list" : "saved with your projects"}).
            </>
          )}{" "}
          Changes here no longer reach it.
        </Notice>
        {notes.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs font-semibold text-ink">To do in the editor</p>
            <ul className="space-y-0.5 text-xs leading-snug text-ink-80">
              {notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        )}
        <button type="button" className={`${PRIMARY_BUTTON} w-full`} disabled={!!busy} onClick={open}>
          {busy === "open" ? <Spinner className="size-3.5" /> : <FolderOpen className="size-3.5" aria-hidden />}
          Open in the editor
        </button>
        {!onServer && <p className={HINT}>The project open in the editor now is filed away in the project list, as when switching. Save any editor tab first.</p>}
        {errors.length > 0 && <Notice tone="error">{errors.join(" · ")}</Notice>}
      </div>
    );

  return (
    <div className="space-y-2">
      <button type="button" className={`${PRIMARY_BUTTON} w-full`} disabled={!ready || !!busy} onClick={make}>
        {busy === "make" ? <Spinner className="size-3.5" /> : <Sparkles className="size-3.5" aria-hidden />}
        Make the project
      </button>
      <p className={HINT}>
        {!ready
          ? "Once everything above is filled in."
          : onServer
            ? "Makes a project only you can open until you share it; the template isn't changed."
            : inBrowser
              ? "Makes the project in this browser, where the editor keeps its projects; the template isn't changed."
            : "Copies the files into the project's own folder and writes its file; the template isn't changed."}
      </p>
      {errors.length > 0 && (
        <Notice tone="error">
          <ul className="space-y-0.5">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Notice>
      )}
    </div>
  );
}
