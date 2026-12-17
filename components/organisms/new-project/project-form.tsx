"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { checkDraft, formAssets, plural, topViews, type Draft, type DraftEntity, type DraftFile, type FieldInput as Value } from "@/lib/draft";
import type { ContractTemplate } from "@/lib/templates/manifest";
import { HINT, LABEL, SURFACE } from "@/components/atoms/styles";
import { Select } from "@/components/molecules/select";
import { Spinner } from "@/components/atoms/spinner";
import { Notice } from "@/components/molecules/notice";
import { Step } from "@/components/molecules/step";
import { FieldInput } from "./field-input";
import { FileSlot } from "./file-slot";
import { HierarchyEditor } from "./hierarchy-editor";
import { SharedMedia } from "./shared-media";
import { SheetImport } from "./sheet-import";
import { MakeProject } from "./make-project";

type Field = ContractTemplate["fields"][string][number];
type SaveState = { kind: "saved" | "saving" | "dirty" } | { kind: "error"; message: string };

const SAVE_AFTER_MS = 800;

/**
 * The New project form, generated from the template: the project's data by
 * section, branding, settings, the project's files, then the hierarchy with
 * each entity's data and files. Every change is saved to the draft shortly
 * after (data/drafts/), so it can be left and resumed; a save from an older
 * copy (another tab) is refused rather than overwriting. The list of what is
 * still missing comes from checkDraft, the same check creation will run.
 */
export function ProjectForm({ template, initial }: { template: ContractTemplate; initial: Draft }) {
  const [draft, setDraft] = useState(initial);
  const latest = useRef(initial);
  const [save, setSave] = useState<SaveState>({ kind: "saved" });
  const version = useRef(initial.updated);
  const pending = useRef<Draft | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const inFlight = useRef<Promise<void> | null>(null);

  const flush = useCallback(async (): Promise<void> => {
    clearTimeout(timer.current);
    if (inFlight.current) await inFlight.current;
    const next = pending.current;
    if (!next) return;
    pending.current = null;
    setSave({ kind: "saving" });
    inFlight.current = (async () => {
      try {
        const res = await fetch(`/api/drafts/${next.id}`, { method: "PUT", headers: { "Content-Type": "application/json", "If-Match": `"${version.current}"` }, body: JSON.stringify(next) });
        const data = (await res.json()) as { updated?: string; error?: string };
        if (!res.ok || !data.updated) throw new Error(data.error ?? `Saving failed (${res.status})`);
        version.current = data.updated;
        setSave(pending.current ? { kind: "dirty" } : { kind: "saved" });
      } catch (e) {
        pending.current ??= next;
        setSave({ kind: "error", message: (e as Error).message });
      } finally {
        inFlight.current = null;
      }
    })();
    await inFlight.current;
  }, []);

  const update = useCallback(
    (change: (d: Draft) => Draft) => {
      // From a ref, not a state updater: a save right after (before an upload) must see it.
      const next = change(latest.current);
      latest.current = next;
      pending.current = next;
      setDraft(next);
      setSave({ kind: "dirty" });
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), SAVE_AFTER_MS);
    },
    [flush],
  );

  // Leaving with changes not yet saved: save them (and warn if that can't finish).
  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (!pending.current && !inFlight.current) return;
      void flush();
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [flush]);

  const issues = useMemo(() => checkDraft(template, draft), [template, draft]);
  const tops = useMemo(() => topViews(template, draft), [template, draft]);
  const problems = useMemo(() => new Map(issues.map((i) => [i.path, i.message])), [issues]);

  const setValue = (f: Field, v: Value | undefined) =>
    update((d) => {
      const values = { ...d.values };
      if (v === undefined) delete values[f.id];
      else values[f.id] = v;
      return { ...d, values };
    });
  const addFile = (f: DraftFile) => update((d) => ({ ...d, files: [...d.files, f] }));
  const removeFile = (f: DraftFile) => {
    update((d) => ({ ...d, files: d.files.filter((x) => x.id !== f.id) }));
    // The upload itself goes only when nothing else uses it (a reused plan).
    if (!latest.current.files.some((x) => x.src === f.src)) void fetch(`/api/drafts/${draft.id}/files?src=${encodeURIComponent(f.src)}`, { method: "DELETE" });
  };
  const setEntities = (entities: DraftEntity[], files?: DraftFile[]) => update((d) => ({ ...d, entities, files: files ?? d.files }));

  // Project fields by their section, then branding and settings.
  const groups = new Map<string, Field[]>();
  for (const f of template.project ?? []) groups.set(f.section ?? "Project", [...(groups.get(f.section ?? "Project") ?? []), f]);
  if (template.branding?.length) groups.set("Branding", template.branding);
  if (template.settings?.length) groups.set("Settings", template.settings);
  const projectAssets = formAssets(template).filter((a) => a.level === "project");
  const counts = template.levels
    .map((l) => [draft.entities.filter((e) => e.type === l.type).length, l.label] as const)
    .map(([n, label]) => `${n} ${plural(label, n)}`)
    .join(" · ");
  let n = 0;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="space-y-6">
        {[...groups].map(([title, fields]) => (
          <section key={title} className={`${SURFACE} p-4`}>
            <Step n={++n} title={title}>
              <div className="grid gap-3 sm:grid-cols-2">
                {fields.map((f) => (
                  <div key={f.id} className={f.kind === "longtext" || f.kind === "json" || f.kind === "rows" ? "sm:col-span-2" : undefined}>
                    <FieldInput field={f} value={draft.values[f.id]} problem={problems.get(`values.${f.id}`)?.replace(/^.*?: /, "")} onChange={(v) => setValue(f, v)} />
                  </div>
                ))}
              </div>
            </Step>
          </section>
        ))}
        {projectAssets.length > 0 && (
          <section className={`${SURFACE} p-4`}>
            <Step n={++n} title="Project files">
              <div className="grid gap-4 sm:grid-cols-2">
                {projectAssets.map((a) => (
                  <FileSlot key={a.id} draftId={draft.id} asset={a} files={draft.files} onAdd={addFile} onRemove={removeFile} beforeUpload={flush} />
                ))}
              </div>
            </Step>
          </section>
        )}
        <section className={`${SURFACE} p-4`}>
          <Step n={++n} title="Hierarchy" hint={counts}>
            <p className={HINT}>
              Add the {template.levels.map((l) => plural(l.label, 2)).join(", ")} of the project, with each one&apos;s data and files. Each gets a fixed id from its first name; renaming
              it later keeps the id, so outlines and the client&apos;s data stay linked.
            </p>
            <SheetImport template={template} draft={draft} onApply={(entities) => setEntities(entities)} />
            <HierarchyEditor template={template} draft={draft} problems={problems} onEntities={setEntities} onAddFile={addFile} onRemoveFile={removeFile} beforeUpload={flush} />
          </Step>
        </section>
        {!!template.resources?.length && (
          <section className={`${SURFACE} p-4`}>
            <Step n={++n} title="Shared media">
              <p className={HINT}>
                Made once and given to many: a plan per unit type, a photo set, a VR tour. Give each to every unit, or to units by their data; a unit (or a building, for all its
                units) can still choose another in its own card.
              </p>
              <SharedMedia template={template} draft={draft} problems={problems} update={update} onAddFile={addFile} onRemoveFile={removeFile} beforeUpload={flush} />
            </Step>
          </section>
        )}
      </div>

      <aside className={`${SURFACE} sticky top-6 space-y-3 p-4`}>
        <p className="flex items-center gap-2 text-xs font-medium text-ink" role="status">
          {save.kind === "saving" && <Spinner className="size-3.5" />}
          {save.kind === "saved" ? "Draft saved" : save.kind === "saving" ? "Saving…" : save.kind === "dirty" ? "Changes not saved yet" : "Not saved"}
        </p>
        {save.kind === "error" && <Notice tone="error">{save.message}</Notice>}
        <p className={HINT}>Every change is saved as a draft; come back to it from the New project screen.</p>
        {issues.length === 0 ? (
          <Notice tone="success">Everything the template needs is filled in.</Notice>
        ) : (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-ink">Still to do ({issues.length})</p>
            <ul className="max-h-[50vh] space-y-1 overflow-y-auto">
              {issues.slice(0, 60).map((i) => (
                <li key={i.path} className="text-[11px] leading-snug text-ink-80">
                  {i.message}
                </li>
              ))}
              {issues.length > 60 && <li className={HINT}>…and {issues.length - 60} more</li>}
            </ul>
          </div>
        )}
        {tops.length > 1 && (
          <div className="space-y-1">
            <span className={LABEL}>Starting view</span>
            <Select
              value={tops.some((e) => e.id === draft.start) ? draft.start! : tops[0].id}
              onChange={(id) => update((d) => ({ ...d, start: id }))}
              options={tops.map((e) => ({ value: e.id, label: e.label }))}
              aria-label="Starting view"
            />
            <p className={HINT}>
              What visitors see first. {tops.length - 1 === 1 ? "The other view is" : `The other ${tops.length - 1} views are`} reached from it by markers, which you place in the editor.
            </p>
          </div>
        )}
        <MakeProject
          draft={draft}
          ready={issues.length === 0 && save.kind !== "error"}
          beforeMake={flush}
          onMade={(made, updated) => {
            // The server marked the draft; take its version so the next save isn't refused.
            const next = { ...latest.current, made, updated };
            latest.current = next;
            version.current = updated;
            setDraft(next);
          }}
        />
      </aside>
    </div>
  );
}
