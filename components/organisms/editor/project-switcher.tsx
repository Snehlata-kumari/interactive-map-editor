"use client";

import { Modal } from "@/components/organisms/common/modal";
import { FileSpreadsheet, Folder, LayoutTemplate, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { deleteProject, editorStorage, listProjects, newProject, openProject } from "@/lib/browser-store";
import { Spinner } from "@/components/atoms/spinner";
import { BUTTON, ICON_ACTION_DANGER, INPUT, LABEL, LINK, PRIMARY_BUTTON } from "@/components/atoms/styles";
import { Select } from "@/components/molecules/select";
import { createDraft, draftHref } from "@/lib/draft-client";
import { useTemplates } from "@/lib/use-templates";
import { ImportFacilities } from "./import-facilities";

interface Entry {
  name: string;
  title: string;
  scenes: number;
  updated: string;
}

const editedOn = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

interface Props {
  title: string;
  /** Unsaved changes: they're saved before switching. */
  dirty: boolean;
  onSave: () => Promise<boolean>;
  /** Called right before the page reloads into the other project. */
  onLeave: () => void;
  onStatus: (message: string, error?: boolean) => void;
}

/**
 * New project / open another one. The open project is filed away in
 * data/projects/ (nothing is deleted), then the editor reloads. The bin
 * deletes a waiting project (never the open one), after a confirmation.
 * A new project is blank or on a template (files editor): on a template,
 * Continue starts its form (a draft, app/editor/drafts) with the name filled in.
 */
export function ProjectSwitcher({ title, dirty, onSave, onLeave, onStatus }: Props) {
  const [projects, setProjects] = useState<Entry[] | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [template, setTemplate] = useState("");
  const [busy, setBusy] = useState(false);
  const [importing, setImporting] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const inBrowser = editorStorage() === "browser";
  const router = useRouter();
  const templates = useTemplates()?.filter((t) => t.status !== "draft");
  // Projects can share a title (the open one's counts too): those are told apart by their folder name.
  const repeated = (p: Entry) => p.title === title || !!projects?.some((o) => o.name !== p.name && o.title === p.title);
  const nameOf = (p: Entry) => (repeated(p) ? `${p.title} (${p.name})` : p.title);

  // Mounted only when its section is opened, so the list loads on demand.
  useEffect(() => {
    let live = true;
    (inBrowser ? listProjects() : fetch("/api/projects").then((r) => r.json()).then((d: { projects: Entry[] }) => d.projects))
      .then((list) => live && setProjects(list))
      .catch(() => live && setProjects([]));
    return () => {
      live = false;
    };
  }, [inBrowser, refresh]);

  const switchTo = async (body: { action: "new"; title: string } | { action: "open"; name: string }) => {
    setBusy(true);
    try {
      if (dirty && !(await onSave())) return;
      if (inBrowser) {
        if (body.action === "new") await newProject(body.title);
        else await openProject(body.name);
        onLeave();
        return window.location.reload();
      }
      const res = await fetch("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) return onStatus(data.error ?? `Failed (${res.status})`, true);
      onLeave();
      window.location.reload(); // a fresh editor for the other project
    } catch (e) {
      onStatus((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  /** Saves the open project if needed, then starts a draft on the template and opens its form. */
  const startOnTemplate = async () => {
    setBusy(true);
    try {
      if (dirty && !(await onSave())) return;
      const chosen = templates?.find((t) => t.id === template);
      if (!chosen) return onStatus("That template isn't available", true);
      const id = await createDraft(chosen, newTitle.trim());
      onLeave();
      router.push(draftHref(`/editor/drafts/${id}`));
    } catch (e) {
      onStatus((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (p: Entry) => {
    if (inBrowser) {
      if (!window.confirm(`Delete “${nameOf(p)}”, ${p.scenes} scenes, from this browser? Download a backup first if you may need it.`)) return;
      await deleteProject(p.name);
      return setRefresh((n) => n + 1);
    }
    if (!window.confirm(`Delete “${p.title}” (data/projects/${p.name}, ${p.scenes} scenes, edited ${editedOn(p.updated)})? Its images and videos stay in public/. If it was committed, git history still has it.`)) return;
    setBusy(true);
    try {
      const res = await fetch("/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete", name: p.name }) });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) return onStatus(data.error ?? `Failed (${res.status})`, true);
      onStatus(`“${nameOf(p)}” deleted`);
      setRefresh((n) => n + 1);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {importing && (
        <Modal onClose={() => setImporting(false)}>
          <ImportFacilities onClose={() => setImporting(false)} onOpen={(name) => switchTo({ action: "open", name })} />
        </Modal>
      )}

      <form
        className="space-y-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!newTitle.trim()) return;
          if (template) void startOnTemplate();
          else void switchTo({ action: "new", title: newTitle });
        }}
      >
        <span className={LABEL}>New project</span>
        <Select
          value={template}
          onChange={setTemplate}
          aria-label="Template for the new project"
          options={[{ value: "", label: "Blank (no template)" }, ...(templates ?? []).map((t) => ({ value: t.id, label: `${t.name} · v${t.version}` }))]}
        />
        <div className="flex gap-1.5">
          <input aria-label="New project name" className={INPUT} value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Name, e.g. Marina Residences" />
          <button type="submit" className={`${PRIMARY_BUTTON} shrink-0`} disabled={busy || !newTitle.trim()}>
            {busy ? <Spinner className="size-3.5" /> : <Plus className="size-3.5" aria-hidden />}
            {template ? "Continue" : "Create"}
          </button>
        </div>
        <p className="text-[12px] leading-snug text-ink-48">
          {template
            ? "Opens the template's form; the project is made from it at the end."
            : <>“{title}” is {dirty ? "saved first, then " : ""}kept, so you can open it again.</>}
        </p>
      </form>

      {/* Like switching projects: unsaved changes are saved first. */}
      <button
        type="button"
        className={`${BUTTON} w-full`}
        disabled={busy}
        onClick={async () => {
          if (dirty && !(await onSave())) return;
          onLeave();
          router.push(draftHref("/editor/new"));
        }}
      >
        <LayoutTemplate className="size-3.5" aria-hidden />
        Templates and drafts…
      </button>

      <div className="border-t border-hairline pt-3">
        <span className={LABEL}>Open another project</span>
        {projects === null ? (
          <p className="flex items-center gap-2 py-2 text-xs text-ink-48">
            <Spinner className="size-3.5" />
            Loading projects…
          </p>
        ) : projects.length === 0 ? (
          <p className="rounded-lg bg-parchment px-3 py-2.5 text-xs text-ink-48">No other projects yet. “{title}” stays here while you start a new one.</p>
        ) : (
          <ul className="-mx-1 max-h-48 overflow-y-auto">
            {projects.map((p) => (
              <li key={p.name} className="group flex min-h-10 py-1 items-center gap-2 rounded-lg px-1.5 hover:bg-black/5 focus-within:bg-black/5">
                <Folder className="size-4 shrink-0 text-ink-48" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium text-ink" title={p.title}>
                    {p.title}
                    {repeated(p) && <span className="ml-1.5 font-mono font-normal text-ink-48">{p.name}</span>}
                  </span>
                  <span className="block truncate text-[12px] leading-tight text-ink-48">
                    {p.scenes} scene{p.scenes === 1 ? "" : "s"} · edited {editedOn(p.updated)}
                  </span>
                </span>
                <button
                  type="button"
                  className={ICON_ACTION_DANGER}
                  disabled={busy}
                  onClick={() => remove(p)}
                  aria-label={`Delete ${nameOf(p)}`}
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
                <button type="button" className={LINK} disabled={busy} aria-label={`Open ${nameOf(p)}`} onClick={() => switchTo({ action: "open", name: p.name })}>
                  Open
                </button>
              </li>
            ))}
          </ul>
        )}
        {projects !== null && projects.length > 0 && <p className="mt-1 text-[12px] leading-snug text-ink-48">“{title}” is open, so it isn&apos;t listed: to delete it, open another first.</p>}
      </div>

      <button type="button" className={`${BUTTON} w-full`} disabled={busy} onClick={() => setImporting(true)}>
        <FileSpreadsheet className="size-3.5" aria-hidden />
        Import from GIS files
      </button>
    </div>
  );
}
