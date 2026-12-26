"use client";

import { CircleCheck, ListChecks } from "lucide-react";
import { useMemo, useState } from "react";
import { BUTTON, HINT, LINK } from "@/components/atoms/styles";
import { DialogShell } from "@/components/organisms/common/dialog-shell";
import { type Finding, type FindingGroup, findings } from "@/lib/progress";
import { sceneName } from "@/lib/scene-tree";
import { checkProject, gaps, issueTarget, templateOf } from "@/lib/template-data";
import type { Project } from "@/lib/types";
import { useStoredContract, useTemplates } from "@/lib/use-templates";

interface Props {
  project: Project;
  /** Open a scene (and select the shape) a finding points at. */
  onShow: (scene: string, shape?: string) => void;
  onClose: () => void;
}

/** Rows listed per group before "show all". */
const FIRST = 8;

/** What is left to do before publishing, unsaved edits included. */
export function ProgressDialog({ project, onShow, onClose }: Props) {
  const templates = useTemplates();
  const stored = useStoredContract(project.baseId);
  const loading = !!project.contract && (!templates || stored.loading);
  const [open, setOpen] = useState(new Set<string>());

  const groups = useMemo(() => {
    const own = findings(project);
    if (!project.contract || loading) return own;
    // The template's checks: the file as Save would write it, and required data.
    const template = templateOf(project, templates ?? []);
    // Without the stored file (the browser-saved editor) the check can't see all
    // the project refers to, and would report errors that aren't there.
    const issues = stored.base ? checkProject(project, template, stored.base) : [];
    const toFinding = (path: string, message: string): Finding => {
      const target = issueTarget(path);
      return { scene: target?.scene ?? "", shape: target?.shape, note: target ? message : `${path}: ${message}` };
    };
    const extra: FindingGroup[] = [
      { id: "errors", level: "fix", title: "Errors in the project file", hint: "The viewer may refuse the project.", items: issues.filter((i) => i.severity === "error").map((i) => toFinding(i.path, i.message)) },
      {
        id: "missing",
        level: "fix",
        title: "Required data missing",
        hint: "The template asks for these.",
        items: (template ? gaps(project, template) : []).flatMap((g) => g.missing.map((m) => ({ ...m, note: g.field.label }))),
      },
      { id: "warnings", level: "check", title: "Warnings", hint: "Worth a look.", items: issues.filter((i) => i.severity === "warning").map((i) => toFinding(i.path, i.message)) },
    ];
    return [...extra, ...own].filter((g) => g.items.length).sort((a, b) => Number(a.level === "check") - Number(b.level === "check"));
  }, [project, loading, templates, stored.base]);

  const scenes = new Map(project.scenes.map((s) => [s.id, s]));
  const toFix = groups.filter((g) => g.level === "fix").reduce((n, g) => n + g.items.length, 0);
  const flagged = new Set(groups.flatMap((g) => g.items.map((i) => i.scene)).filter((id) => scenes.has(id)));
  const done = project.scenes.length - flagged.size;

  return (
    <DialogShell
      titleId="progress-title"
      icon={ListChecks}
      title="Progress"
      subtitle="What is left to do before you publish. Unsaved changes are included."
      size="lg"
      onClose={onClose}
      footer={
        <>
          <span className="text-xs text-ink-48">Click a name to go to it.</span>
          <button type="button" className={BUTTON} onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      {!project.scenes.length ? (
        <p className={HINT}>Nothing to check yet: add a scene first.</p>
      ) : (
        <>
          <div className="space-y-1.5">
            <p role="status" className={`text-sm font-semibold ${toFix ? "text-ink" : "text-success"}`}>
              {loading ? "Checking the template…" : toFix ? `${toFix} thing${toFix === 1 ? "" : "s"} to fix before publishing` : "Nothing has to be fixed before publishing"}
            </p>
            <div role="progressbar" aria-label="Scenes with nothing left to do" aria-valuenow={done} aria-valuemin={0} aria-valuemax={project.scenes.length} className="h-1.5 overflow-hidden rounded-full bg-parchment">
              <div className="h-full rounded-full bg-success" style={{ width: `${(done / project.scenes.length) * 100}%` }} />
            </div>
            <p className={HINT}>
              {done} of {project.scenes.length} scenes have nothing flagged.
            </p>
          </div>

          {!loading && !!project.contract && !stored.base && <p className={HINT}>The project file itself isn&apos;t checked here, only what the editor holds. The full check needs the editor that saves to files.</p>}

          {!loading && !groups.length && (
            <p className="flex items-center gap-2 text-xs text-ink-80">
              <CircleCheck className="size-4 text-success" aria-hidden />
              No problems found.
            </p>
          )}

          {groups.map((g) => (
            <section key={g.id} className="space-y-1">
              <h3 className="flex items-center gap-2 text-xs font-semibold">
                <span className={`size-2 rounded-full ${g.level === "fix" ? "bg-danger" : "bg-warning"}`} aria-hidden />
                {g.title}
                <span className="font-medium text-ink-48">
                  {g.items.length} · {g.level === "fix" ? "fix before publishing" : "check"}
                </span>
              </h3>
              <p className={HINT}>{g.hint}</p>
              <ul className="space-y-0.5">
                {g.items.slice(0, open.has(g.id) ? undefined : FIRST).map((item, n) => {
                  const scene = scenes.get(item.scene);
                  return (
                    <li key={n} className="text-xs leading-snug">
                      {scene && (
                        <button type="button" className={LINK} onClick={() => onShow(scene.id, item.shape)}>
                          {item.shape ? `${item.shape} in ` : ""}
                          {sceneName(project.scenes, scene)}
                        </button>
                      )}{" "}
                      <span className="text-ink-48">{item.note}</span>
                    </li>
                  );
                })}
              </ul>
              {g.items.length > FIRST && !open.has(g.id) && (
                <button type="button" className={LINK} onClick={() => setOpen(new Set([...open, g.id]))}>
                  Show all {g.items.length}
                </button>
              )}
            </section>
          ))}
        </>
      )}
    </DialogShell>
  );
}
