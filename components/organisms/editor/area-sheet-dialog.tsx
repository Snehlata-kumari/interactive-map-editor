"use client";

import { FileSpreadsheet } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Spinner } from "@/components/atoms/spinner";
import { BUTTON, HINT, PRIMARY_BUTTON } from "@/components/atoms/styles";
import { Notice } from "@/components/molecules/notice";
import { DialogShell } from "@/components/organisms/common/dialog-shell";
import { type RawSheet, importAreas, isAreasWorkbook } from "@/lib/areas-import";
import type { Project } from "@/lib/types";

interface Props {
  project: Project;
  /** The project with the sheet's details in, and which scenes were renamed. */
  onApply: (project: Project, renamed: Record<string, string>) => void;
  onClose: () => void;
}

/** Rows listed before "…and N more". */
const SHOWN = 100;

/**
 * "Area details from a spreadsheet": a workbook with Areas / Columns / Options /
 * Scenes sheets (lib/areas-import.ts) filled in onto the outlines already drawn.
 * Read here, shown as what it will change, and applied as one undo step.
 */
export function AreaSheetDialog({ project, onApply, onClose }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [file, setFile] = useState<{ name: string; sheets: RawSheet[] }>();

  // Against the project as it is now, so the preview and Apply never disagree.
  const plan = useMemo(() => (file && isAreasWorkbook(file.sheets) ? importAreas(project, file.sheets) : undefined), [file, project]);

  const read = async (picked: File | undefined) => {
    if (!picked) return;
    setBusy(true);
    setError(undefined);
    setFile(undefined);
    try {
      const body = new FormData();
      body.append("file", picked);
      const res = await fetch("/api/sheet", { method: "POST", body });
      const data = (await res.json()) as { sheets?: RawSheet[]; error?: string };
      if (!res.ok || !data.sheets) throw new Error(data.error ?? `Couldn't read it (${res.status})`);
      setFile({ name: picked.name, sheets: data.sheets });
      if (!isAreasWorkbook(data.sheets)) setError(`“${picked.name}” has no “Areas” sheet with Scene and Area ID columns. Sheets found: ${data.sheets.map((s) => s.name).join(", ")}.`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const changes = plan ? plan.areasUpdated + plan.scenesRenamed + plan.titlesChanged : 0;
  const hardStop = plan && !plan.areasUpdated && !plan.scenesRenamed && !plan.titlesChanged;

  return (
    <DialogShell
      titleId="area-sheet-title"
      icon={FileSpreadsheet}
      title="Area details from a spreadsheet"
      subtitle="Fill in names, details, colours and links on the areas you have outlined, from the client's workbook."
      size="lg"
      busy={busy}
      onClose={onClose}
      footer={
        <>
          <span className="text-xs text-ink-48">Only filled cells change anything. One undo step.</span>
          <button type="button" className={BUTTON} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={PRIMARY_BUTTON} disabled={!plan || !!hardStop} onClick={() => plan && onApply(plan.project, plan.renamed)}>
            Apply{changes ? ` (${changes})` : ""}
          </button>
        </>
      }
    >
      <div className="space-y-2">
        <p className={HINT}>
          The <b>Areas</b> sheet has one row per outline (its <b>Scene</b> and <b>Area ID</b>). <b>Columns</b> says which extra columns are filters, ranges or card-only;{" "}
          <b>Options</b> gives each filter value its colour; <b>Scenes</b> renames scenes and sets their titles. Outlines are never added: draw them first.
        </p>
        <input ref={input} type="file" className="sr-only" accept=".xlsx,.csv,text/csv" aria-label="Workbook to import" onChange={(e) => read(e.target.files?.[0])} />
        <button type="button" className={BUTTON} disabled={busy} onClick={() => input.current?.click()}>
          {busy ? <Spinner className="size-3.5" /> : <FileSpreadsheet className="size-3.5" aria-hidden />}
          {file ? "Choose another file" : "Choose a .xlsx file"}
        </button>
      </div>

      {error && <Notice tone="error">{error}</Notice>}

      {plan && (
        <div className="space-y-3">
          <Notice tone={plan.problems.length ? "warn" : "info"}>
            {file?.name}: {plan.areasUpdated} area{plan.areasUpdated === 1 ? "" : "s"} updated
            {plan.categoriesAdded > 0 && `, ${plan.categoriesAdded} categor${plan.categoriesAdded === 1 ? "y" : "ies"} added`}
            {plan.scenesRenamed > 0 && `, ${plan.scenesRenamed} scene${plan.scenesRenamed === 1 ? "" : "s"} renamed`}
            {plan.titlesChanged > 0 && `, ${plan.titlesChanged} title${plan.titlesChanged === 1 ? "" : "s"} changed`}
            {plan.problems.length > 0 && `. ${plan.problems.length} row${plan.problems.length === 1 ? "" : "s"} skipped`}.
          </Notice>
          {plan.problems.length > 0 && (
            <ul className="max-h-48 space-y-0.5 overflow-y-auto text-[12px] text-ink-80">
              {plan.problems.slice(0, SHOWN).map((p, i) => (
                <li key={i}>{p}</li>
              ))}
              {plan.problems.length > SHOWN && <li className={HINT}>…and {plan.problems.length - SHOWN} more</li>}
            </ul>
          )}
          {plan.notKept.length > 0 && <p className={HINT}>Not kept: {plan.notKept.join("; ")}.</p>}
        </div>
      )}
    </DialogShell>
  );
}
