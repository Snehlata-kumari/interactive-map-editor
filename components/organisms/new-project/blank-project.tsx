"use client";

import { FilePlus2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PRIMARY_BUTTON } from "@/components/atoms/styles";
import { Spinner } from "@/components/atoms/spinner";
import { FORM_INPUT } from "./form-ui";

/** The quickest start: a name, then straight into an empty editor. */
export function BlankProject() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError("Give the project a name first");
    setBusy(true);
    setError(undefined);
    try {
      const res = await fetch("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "new", title }) });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? `Couldn't create it (${res.status})`);
      router.push("/editor");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={create} noValidate className="rounded-xl border border-hairline bg-surface p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-selected text-action">
          <FilePlus2 className="size-5" aria-hidden />
        </span>
        <span className="min-w-48 flex-1">
          <label htmlFor="blank-title" className="block text-sm font-semibold text-ink">
            Blank project
          </label>
          <span className="block text-xs text-ink-48">Add your own pictures and draw on them. The project open now is kept.</span>
        </span>
        <input id="blank-title" className={`${FORM_INPUT} !w-64`} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Project name, e.g. Marina Residences" aria-invalid={!!error || undefined} />
        <button type="submit" className={PRIMARY_BUTTON} disabled={busy}>
          {busy && <Spinner className="size-3.5" />}
          Create and open
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs text-danger">
          {error}
        </p>
      )}
    </form>
  );
}
