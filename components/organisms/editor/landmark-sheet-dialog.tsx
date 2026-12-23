"use client";

import { Download, FileSpreadsheet, MapPinned } from "lucide-react";
import { useMemo, useState } from "react";
import { BUTTON, HINT, PRIMARY_BUTTON } from "@/components/atoms/styles";
import { BusyNote } from "@/components/molecules/busy-note";
import { FilePicker } from "@/components/molecules/file-picker";
import { Notice } from "@/components/molecules/notice";
import { DialogShell } from "@/components/organisms/common/dialog-shell";
import { landmarkSheets } from "@/lib/client-kit";
import { colourTable, landmarkTable, planLandmarks, type SheetTable } from "@/lib/landmark-sheet";
import type { Project, Scene } from "@/lib/types";
import { writeXlsx } from "@/lib/xlsx-write";

const some = (list: string[], n = 8) => list.slice(0, n).join(", ") + (list.length > n ? ` and ${list.length - n} more` : "");
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** "Landmarks and colours": the workbook's two sheets onto the open picture and the project; shown first, one undo step. */
export function LandmarkSheetDialog({ project, scene, onApply, onClose }: { project: Project; scene: Scene; onApply: (project: Project, message: string) => void; onClose: () => void }) {
  const [book, setBook] = useState<{ file: string; sheets: SheetTable[] }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const plan = useMemo(() => (book ? planLandmarks(project, scene.id, book.sheets) : undefined), [project, scene.id, book]);

  const read = async (file: File) => {
    setBusy(true);
    setError(undefined);
    setBook(undefined);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/sheet", { method: "POST", body });
      const data = (await res.json()) as { sheets?: SheetTable[]; error?: string };
      if (!res.ok || !data.sheets) throw new Error(data.error ?? `Couldn't read it (${res.status})`);
      if (!landmarkTable(data.sheets) && !colourTable(data.sheets)) throw new Error("No sheet here has a “Landmark” column, or “Filter”, “Option” and “Colour” columns. Download the blank sheet to see the layout.");
      setBook({ file: file.name, sheets: data.sheets });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const blank = () => {
    const url = URL.createObjectURL(new Blob([writeXlsx(landmarkSheets(project)) as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    Object.assign(document.createElement("a"), { href: url, download: "landmarks-and-colours.xlsx" }).click();
    URL.revokeObjectURL(url);
  };

  const changed = !!plan && plan.project !== project;
  return (
    <DialogShell
      titleId="landmark-sheet-title"
      icon={MapPinned}
      title="Landmarks and colours"
      subtitle={`Landmarks and routes go onto “${scene.title}”. Colours apply to the whole project.`}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          {busy ? <BusyNote>Reading the spreadsheet…</BusyNote> : <span className="text-xs text-ink-48">Only filled cells change anything. Nothing is removed.</span>}
          <button type="button" className={BUTTON} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={PRIMARY_BUTTON}
            disabled={!changed || busy}
            onClick={() =>
              plan &&
              onApply(plan.project, [plan.added.length && `${count(plan.added.length, "landmark")} added`, plan.updated.length && `${plan.updated.length} updated`, plan.routes && count(plan.routes, "route"), plan.colours && count(plan.colours, "colour")].filter(Boolean).join(", ") || "Groups added")
            }
          >
            Apply
          </button>
        </>
      }
    >
      <FilePicker icon={FileSpreadsheet} label="Spreadsheet" hint="The project's workbook, or any .xlsx / .csv with a Landmark column" accept=".xlsx,.csv" disabled={busy} value={book?.file} onFiles={(f) => f[0] && read(f[0])} />
      <button type="button" className={BUTTON} onClick={blank}>
        <Download className="size-3.5" aria-hidden />
        Blank sheet with this project&apos;s filters
      </button>
      {error && <Notice tone="error">{error}</Notice>}
      {plan && (
        <section className="space-y-2 rounded-xl border border-hairline bg-parchment/60 p-4 text-xs text-ink-80" aria-label="What will change">
          <h3 className="font-semibold text-ink">What will change</h3>
          <ul className="space-y-1">
            {!changed && <li>Nothing: the project already has all of this.</li>}
            {plan.added.length > 0 && <li><b className="text-ink">{count(plan.added.length, "landmark")}</b> added: {some(plan.added)}</li>}
            {plan.toPlace.length > 0 && <li className="text-warning">No X and Y for {some(plan.toPlace)}: they go in a row at the top left, to drag into place.</li>}
            {plan.updated.length > 0 && <li><b className="text-ink">{plan.updated.length}</b> updated: {some(plan.updated)}</li>}
            {plan.groups.length > 0 && <li>New groups: {some(plan.groups)}</li>}
            {plan.routes > 0 && <li><b className="text-ink">{count(plan.routes, "route")}</b> added or changed</li>}
            {plan.colours > 0 && <li><b className="text-ink">{count(plan.colours, "colour")}</b> or icon styles changed</li>}
          </ul>
          {plan.problems.length > 0 && (
            <details open={plan.problems.length < 6}>
              <summary className="cursor-pointer font-semibold text-warning">{count(plan.problems.length, "problem")}, those cells are skipped</summary>
              <ul className="mt-1 max-h-40 space-y-0.5 overflow-y-auto">
                {plan.problems.slice(0, 60).map((p) => <li key={p}>{p}</li>)}
                {plan.problems.length > 60 && <li className={HINT}>…and {plan.problems.length - 60} more</li>}
              </ul>
            </details>
          )}
        </section>
      )}
    </DialogShell>
  );
}
