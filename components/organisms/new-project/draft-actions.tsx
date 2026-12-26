"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmButton } from "@/components/molecules/confirm-button";
import { PRIMARY_BUTTON } from "@/components/atoms/styles";
import { Spinner } from "@/components/atoms/spinner";
import { createDraft, draftHref, removeDraft } from "@/lib/draft-client";
import type { ContractTemplate } from "@/lib/templates/manifest";

/** Starts a draft on a template and opens its form. */
export function StartDraft({ template }: { template: ContractTemplate }) {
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
            router.push(draftHref(`/editor/drafts/${await createDraft(template)}`));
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

/** Deletes a draft and its uploads, after a second click (no browser dialog). `onDeleted`: refresh the list (default: the page). */
export function DeleteDraft({ id, name, onDeleted }: { id: string; name: string; onDeleted?: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      <ConfirmButton
        label={`Delete ${name}`}
        confirmText="Delete draft and its files?"
        disabled={busy}
        onConfirm={async () => {
          setBusy(true);
          setFailed(false);
          const ok = await removeDraft(id).then(() => true, () => false);
          if (ok) return (onDeleted ?? router.refresh)();
          setFailed(true);
          setBusy(false);
        }}
      >
        {busy ? <Spinner className="size-3" /> : <Trash2 className="size-3.5" aria-hidden />}
      </ConfirmButton>
      {failed && <span role="alert" className="text-[12px] text-danger">Couldn&apos;t delete. Try again</span>}
    </span>
  );
}
