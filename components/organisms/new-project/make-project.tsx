"use client";

import { FolderOpen, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Draft } from "@/lib/draft";
import { HINT, PRIMARY_BUTTON } from "@/components/atoms/styles";
import { Spinner } from "@/components/atoms/spinner";
import { Notice } from "@/components/molecules/notice";

/**
 * Making the project from the draft, once nothing is missing: saves pending
 * changes, then the server copies the files into the project's own folder
 * and writes its file (data/projects/<slug>/). Then: what's left to do in the
 * editor, and opening it there (the open project is filed away first, as
 * when switching projects).
 */
export function MakeProject({ draft, ready, beforeMake, onMade }: { draft: Draft; ready: boolean; beforeMake: () => Promise<void>; onMade: (made: NonNullable<Draft["made"]>, updated: string) => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"make" | "open">();
  const [errors, setErrors] = useState<string[]>([]);
  const [notes, setNotes] = useState<string[]>([]);

  const make = async () => {
    setBusy("make");
    setErrors([]);
    try {
      await beforeMake();
      const res = await fetch(`/api/drafts/${draft.id}/create`, { method: "POST" });
      const data = (await res.json()) as { slug?: string; notes?: string[]; updated?: string; errors?: string[]; error?: string };
      if (!res.ok || !data.slug || !data.updated) throw new Error((data.errors ?? [data.error ?? `Couldn't make it (${res.status})`]).join("\n"));
      setNotes(data.notes ?? []);
      onMade({ slug: data.slug, at: new Date().toISOString() }, data.updated);
    } catch (e) {
      setErrors((e as Error).message.split("\n"));
    } finally {
      setBusy(undefined);
    }
  };

  const open = async () => {
    if (!draft.made) return;
    setBusy("open");
    const res = await fetch("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "open", name: draft.made.slug }) });
    if (res.ok) router.push("/editor");
    else {
      setErrors([((await res.json()) as { error?: string }).error ?? `Couldn't open it (${res.status})`]);
      setBusy(undefined);
    }
  };

  if (draft.made)
    return (
      <div className="space-y-2">
        <Notice tone="success">
          Made as <strong>{draft.made.slug}</strong> (data/projects/{draft.made.slug}/). Changes here no longer reach it.
        </Notice>
        {notes.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs font-semibold text-ink">To do in the editor</p>
            <ul className="space-y-0.5 text-[11px] leading-snug text-ink-80">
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
        <p className={HINT}>The project open in the editor now is filed away in the project list, as when switching. Save any editor tab first.</p>
        {errors.length > 0 && <Notice tone="error">{errors.join(" · ")}</Notice>}
      </div>
    );

  return (
    <div className="space-y-2">
      <button type="button" className={`${PRIMARY_BUTTON} w-full`} disabled={!ready || !!busy} onClick={make}>
        {busy === "make" ? <Spinner className="size-3.5" /> : <Sparkles className="size-3.5" aria-hidden />}
        Make the project
      </button>
      <p className={HINT}>{ready ? "Copies the files into the project's own folder and writes its file; the template isn't changed." : "Once everything above is filled in."}</p>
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
