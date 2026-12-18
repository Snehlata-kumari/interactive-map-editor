"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PRIMARY_BUTTON } from "@/components/atoms/styles";
import { Spinner } from "@/components/atoms/spinner";

/** Makes an empty draft on a template (name: the project's name field) and returns its id. */
export async function createDraft(template: string, name?: string) {
  const res = await fetch("/api/drafts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ template, name }) });
  const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
  if (!res.ok || !data.id) throw new Error(data.error ?? `Couldn't start (${res.status})`);
  return data.id;
}

/** Starts a draft on a template and opens its form. */
export function StartDraft({ template }: { template: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  return (
    <span className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        className={PRIMARY_BUTTON}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(undefined);
          try {
            router.push(`/editor/drafts/${await createDraft(template)}`);
          } catch (e) {
            setError((e as Error).message);
            setBusy(false);
          }
        }}
      >
        {busy ? <Spinner className="size-3.5" /> : <Plus className="size-3.5" aria-hidden />}
        Start with this
      </button>
      {error && <span className="text-xs text-danger">{error}</span>}
    </span>
  );
}

/** Deletes a draft and its uploads, after a second click (no browser dialog). */
export function DeleteDraft({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <button
      type="button"
      aria-label={armed ? `Really delete ${name}?` : `Delete ${name}`}
      className={`inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-[12px] font-medium ${armed ? "bg-danger/10 text-danger" : "text-ink-48 hover:text-danger"}`}
      disabled={busy}
      onBlur={() => setArmed(false)}
      onClick={async () => {
        if (!armed) return setArmed(true);
        setBusy(true);
        setFailed(false);
        const ok = await fetch(`/api/drafts/${id}`, { method: "DELETE" }).then((r) => r.ok, () => false);
        if (ok) router.refresh();
        else {
          setFailed(true);
          setArmed(false);
          setBusy(false);
        }
      }}
    >
      {busy ? <Spinner className="size-3" /> : <Trash2 className="size-3.5" aria-hidden />}
      {armed && "Delete draft and its files?"}
      {failed && !armed && <span role="alert" className="text-danger">Couldn&apos;t delete. Try again</span>}
    </button>
  );
}
