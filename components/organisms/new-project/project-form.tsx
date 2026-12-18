"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { checkDraft, formAssets, plural, topViews, type Draft, type DraftEntity, type DraftFile, type FieldInput as Value } from "@/lib/draft";
import type { ContractTemplate } from "@/lib/templates/manifest";
import { BUTTON_LG, HINT, LABEL, LINK, PRIMARY_BUTTON_LG, SURFACE } from "@/components/atoms/styles";
import { ArrowLeft, ArrowRight } from "lucide-react";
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
import { goToIssue, ShowMissing } from "./form-ui";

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

  const [showMissing, setShowMissing] = useState(false);
  const [step, setStep] = useState(0);
  // A file dropped beside a drop area must not make the browser open it and leave the form.
  useEffect(() => {
    const stop = (e: DragEvent) => e.dataTransfer?.types.includes("Files") && e.preventDefault();
    window.addEventListener("dragover", stop);
    window.addEventListener("drop", stop);
    return () => {
      window.removeEventListener("dragover", stop);
      window.removeEventListener("drop", stop);
    };
  }, []);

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
  // The form in steps: what the template requires first, everything optional together near the end.
  const titles = [...groups.keys()];
  const sectionId = (title: string) => `section-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const basics = titles.filter((t) => groups.get(t)!.some((f) => f.required));
  const extras = titles.filter((t) => !basics.includes(t));
  const filesRequired = projectAssets.some((a) => a.required);
  const levels = template.levels.map((l) => plural(l.label, 2)).join(", ");
  const steps = [
    ...basics.map((title) => ({ id: sectionId(title), title, sections: [sectionId(title)] })),
    { id: "structure", title: levels.charAt(0).toUpperCase() + levels.slice(1), sections: ["section-hierarchy"] },
    ...(projectAssets.length && filesRequired ? [{ id: "files", title: "Project files", sections: ["section-files"] }] : []),
    ...(template.resources?.length ? [{ id: "media", title: "Shared media", sections: ["section-media"] }] : []),
    ...(extras.length || (projectAssets.length && !filesRequired)
      ? [{ id: "extras", title: "Extras (optional)", sections: [...extras.map(sectionId), ...(filesRequired ? [] : ["section-files"])] }]
      : []),
    { id: "review", title: "Review and create", sections: [] as string[] },
  ];
  const sectionOf = (path: string) => {
    const [kind, rest = "", third] = path.split(".");
    if (kind === "values") {
      const title = titles.find((t) => groups.get(t)!.some((f) => f.id === rest));
      return title ? sectionId(title) : "section-hierarchy";
    }
    if (kind === "resources" || (kind === "use" && !third)) return "section-media";
    if (kind === "files") {
      const file = draft.files.find((f) => f.id === rest);
      if (file?.resource) return "section-media";
      if (rest.startsWith("project/") || (file && !file.entity)) return "section-files";
    }
    return "section-hierarchy";
  };
  const stepOf = (section: string) => steps.findIndex((s) => s.sections.includes(section));
  const left = new Map<number, number>();
  for (const i of issues) left.set(stepOf(sectionOf(i.path)), (left.get(stepOf(sectionOf(i.path))) ?? 0) + 1);
  const at = Math.min(step, steps.length - 1);
  const current = steps[at];
  const shown = (section: string) => current.sections.includes(section);
  const goStep = (i: number) => {
    setStep(i);
    window.scrollTo({ top: 0 });
  };
  const jump = (path: string) => {
    setShowMissing(true);
    const section = sectionOf(path);
    setStep(stepOf(section));
    // After the step is on screen.
    setTimeout(() => goToIssue(path, section), 30);
  };

  return (
    <ShowMissing value={showMissing}>
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div className="min-w-0 space-y-4">
        {[...groups].map(([title, fields]) => (
          <section key={title} id={sectionId(title)} hidden={!shown(sectionId(title))} className={`${SURFACE} scroll-mt-6 p-4`}>
            <Step n={at + 1} title={title}>
              <div className="grid gap-3 sm:grid-cols-2">
                {fields.map((f) => (
                  <div key={f.id} data-path={`values.${f.id}`} className={f.kind === "longtext" || f.kind === "json" || f.kind === "rows" ? "sm:col-span-2" : undefined}>
                    <FieldInput field={f} value={draft.values[f.id]} problem={problems.get(`values.${f.id}`)?.replace(/^.*?: /, "")} onChange={(v) => setValue(f, v)} />
                  </div>
                ))}
              </div>
            </Step>
          </section>
        ))}
        {projectAssets.length > 0 && (
          <section id="section-files" hidden={!shown("section-files")} className={`${SURFACE} scroll-mt-6 p-4`}>
            <Step n={at + 1} title="Project files">
              <div className="grid gap-4 sm:grid-cols-2">
                {projectAssets.map((a) => (
                  <FileSlot key={a.id} draftId={draft.id} asset={a} files={draft.files} onAdd={addFile} onRemove={removeFile} beforeUpload={flush} />
                ))}
              </div>
            </Step>
          </section>
        )}
        <section id="section-hierarchy" hidden={!shown("section-hierarchy")} className={`${SURFACE} scroll-mt-6 p-4`}>
          <Step n={at + 1} title="Hierarchy" hint={counts}>
            <p className={HINT}>
              Add the {template.levels.map((l) => plural(l.label, 2)).join(", ")} of the project, with each one&apos;s data and files. Each gets a fixed id from its first name; renaming
              it later keeps the id, so outlines and the client&apos;s data stay linked.
            </p>
            <SheetImport template={template} draft={draft} onApply={(entities) => setEntities(entities)} />
            <HierarchyEditor template={template} draft={draft} problems={problems} onEntities={setEntities} onAddFile={addFile} onRemoveFile={removeFile} beforeUpload={flush} />
          </Step>
        </section>
        {!!template.resources?.length && (
          <section id="section-media" hidden={!shown("section-media")} className={`${SURFACE} scroll-mt-6 p-4`}>
            <Step n={at + 1} title="Shared media">
              <p className={HINT}>
                Made once and given to many: a plan per unit type, a photo set, a VR tour. Give each to every unit, or to units by their data; a unit (or a building, for all its
                units) can still choose another in its own card.
              </p>
              <SharedMedia template={template} draft={draft} problems={problems} update={update} onAddFile={addFile} onRemoveFile={removeFile} beforeUpload={flush} />
            </Step>
          </section>
        )}
        {current.id === "review" && (
          <section className={`${SURFACE} space-y-4 p-4`}>
            <h2 className="text-sm font-semibold text-ink">Review and create</h2>
            <p className="text-xs text-ink-80">
              {counts} · {draft.files.length} {draft.files.length === 1 ? "file" : "files"}
            </p>
            {issues.length === 0 ? (
              <Notice tone="success">Everything the template needs is filled in.</Notice>
            ) : (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-ink">Still to do ({issues.length}). Click one to go to it.</p>
                <ul className="max-h-[45vh] divide-y divide-hairline overflow-y-auto rounded-lg border border-hairline">
                  {issues.slice(0, 60).map((i) => (
                    <li key={i.path}>
                      <button type="button" onClick={() => jump(i.path)} className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-xs text-ink-80 hover:bg-selected">
                        <span className="min-w-0 flex-1">{i.message}</span>
                        <ArrowRight className="size-3.5 shrink-0 text-ink-48" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
                {issues.length > 60 && <p className={HINT}>…and {issues.length - 60} more</p>}
              </div>
            )}
            {tops.length > 1 && (
              <div className="max-w-sm space-y-1">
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
            <div className="max-w-sm">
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
            </div>
          </section>
        )}
        <div className="flex items-center justify-between gap-2">
          {at > 0 ? (
            <button type="button" className={BUTTON_LG} onClick={() => goStep(at - 1)}>
              <ArrowLeft className="size-4" aria-hidden />
              Back
            </button>
          ) : (
            <span />
          )}
          {at < steps.length - 1 && (
            <span className="flex items-center gap-3">
              {left.get(at) ? <span role="status" className="text-xs text-ink-48">{left.get(at)} required {left.get(at) === 1 ? "field" : "fields"} still empty on this step. You can come back to {left.get(at) === 1 ? "it" : "them"}.</span> : null}
            <button type="button" className={PRIMARY_BUTTON_LG} onClick={() => goStep(at + 1)}>
              Next: {steps[at + 1].title}
              <ArrowRight className="size-4" aria-hidden />
            </button>
            </span>
          )}
        </div>
      </div>

      <aside aria-label="Progress" className={`${SURFACE} order-first space-y-3 p-3 lg:sticky lg:top-6 lg:order-none`}>
        <nav aria-label="Steps">
          <ol className="space-y-0.5">
            {steps.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => goStep(i)}
                  aria-current={i === at ? "step" : undefined}
                  className={`flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs ${i === at ? "bg-selected font-semibold text-action-focus" : "text-ink hover:bg-black/5"}`}
                >
                  <span className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold ${i === at ? "bg-action text-white" : "bg-parchment text-ink-48"}`}>{i + 1}</span>
                  <span className="min-w-0 flex-1">{s.title}</span>
                  {left.has(i) && <span className="shrink-0 text-[12px] font-normal text-ink-48">{left.get(i)} left</span>}
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <div className="space-y-1.5 border-t border-hairline px-2 pt-2.5">
          <p className="flex items-center gap-2 text-xs font-medium text-ink" role="status">
            {save.kind === "saving" && <Spinner className="size-3.5" />}
            {save.kind === "saved" ? "Draft saved" : save.kind === "saving" ? "Saving…" : save.kind === "dirty" ? "Changes not saved yet" : "Not saved"}
          </p>
          <p className={HINT}>Saved as you go. You can leave and come back.</p>
          {save.kind === "error" && (
            <Notice tone="error">
              {save.message}{" "}
              <button type="button" className={LINK} onClick={() => void flush()}>
                Try again
              </button>
            </Notice>
          )}
        </div>
      </aside>
    </div>
    </ShowMissing>
  );
}
