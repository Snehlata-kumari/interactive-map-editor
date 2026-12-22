"use client";

import { FileSpreadsheet, FolderOpen, Table2 } from "lucide-react";
import { useMemo, useState } from "react";
import { BUTTON, HINT, PRIMARY_BUTTON } from "@/components/atoms/styles";
import { BusyNote } from "@/components/molecules/busy-note";
import { FilePicker } from "@/components/molecules/file-picker";
import { Notice } from "@/components/molecules/notice";
import { Select, type SelectOption } from "@/components/molecules/select";
import { Step } from "@/components/molecules/step";
import { DialogShell } from "@/components/organisms/common/dialog-shell";
import { slugify, uploadUnitFile } from "@/lib/scene-image";
import type { Project } from "@/lib/types";
import { applyFiles, type FileMatch, matchFiles } from "@/lib/unit-files";
import { planSheet, type Role, suggestRoles } from "@/lib/unit-sheet";
import { useTemplates } from "@/lib/use-templates";

interface Sheet {
  name: string;
  headers: string[];
  rows: string[][];
}

interface Props {
  project: Project;
  /** The project with the data and files in, and what was done. */
  onApply: (project: Project, message: string) => void;
  onClose: () => void;
}

/** Problems listed before "…and N more". */
const SHOWN = 60;
/** Uploads at the same time. */
const AT_ONCE = 4;

const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;
const some = (list: string[], n = 6) => list.slice(0, n).join(", ") + (list.length > n ? ` and ${list.length - n} more` : "");

/** Each file's path inside the picked folder. */
const pathOf = (f: File) => f.webkitRelativePath.split("/").slice(1).join("/") || f.name;

/**
 * "Unit data and files": the client's spreadsheet (any columns: the user says
 * what each one is) and folder of images and PDFs, onto the units already
 * outlined. Everything it will do is shown first; one undo step.
 */
export function UnitSheetDialog({ project, onApply, onClose }: Props) {
  const templates = useTemplates();
  const [book, setBook] = useState<{ file: string; sheets: Sheet[]; at: number }>();
  const [picked, setPicked] = useState<Record<number, Role>>({});
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();

  const sheet = book?.sheets[book.at];
  const suggested = useMemo(
    () => (sheet ? suggestRoles(project, sheet.headers, sheet.rows, (templates ?? []).flatMap((t) => t.levels.map((l) => l.label))) : []),
    [project, sheet, templates],
  );
  const roles = useMemo(() => suggested.map((r, i) => picked[i] ?? r), [suggested, picked]);
  // Against the project as it is now, so the preview and Apply never disagree.
  const plan = useMemo(() => (sheet ? planSheet(project, sheet.headers, sheet.rows, roles) : undefined), [project, sheet, roles]);
  const filled = plan?.project ?? project;
  const found = useMemo(() => (files.length ? matchFiles(filled, files.map((f) => ({ name: f.name, path: pathOf(f) })), plan?.files) : undefined), [filled, files, plan]);

  const read = async (file: File) => {
    setBusy("Reading the spreadsheet…");
    setError(undefined);
    setBook(undefined);
    setPicked({});
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/sheet", { method: "POST", body });
      const data = (await res.json()) as { sheets?: Sheet[]; error?: string };
      if (!res.ok || !data.sheets) throw new Error(data.error ?? `Couldn't read it (${res.status})`);
      const sheets = data.sheets.filter((s) => s.headers.length);
      setBook({ file: file.name, sheets, at: 0 });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(undefined);
    }
  };

  /** Only one column names the unit. */
  const setRole = (at: number, role: Role) =>
    setPicked(() => {
      const next: Record<number, Role> = Object.fromEntries(roles.map((r, i) => [i, r]));
      if (role === "match") roles.forEach((r, i) => r === role && (next[i] = "skip"));
      next[at] = role;
      return next;
    });

  const options: SelectOption[] = [
    { value: "skip", label: "Don't use" },
    { value: "match", label: "Unit ID (matches the units)" },
    ...Object.entries(project.contract?.categories ?? {}).map(([id, c]) => ({ value: `category:${id}`, label: `Filter: ${c.label}` })),
    ...Object.entries(project.contract?.values ?? {}).map(([id, v]) => ({ value: `value:${id}`, label: `Number: ${v.label}` })),
    { value: "new-filter", label: "New filter" },
    { value: "new-range", label: "New number range" },
    { value: "row", label: "Text on the card" },
    { value: "file", label: "File name" },
  ];

  const apply = async () => {
    setError(undefined);
    const matches: FileMatch[] = found?.matches ?? [];
    const src = new Map<number, string>();
    const failed: string[] = [];
    try {
      let done = 0;
      const queue = [...matches];
      const work = async () => {
        for (let m = queue.shift(); m; m = queue.shift()) {
          setBusy(`Storing files: ${++done} of ${matches.length}…`);
          try {
            src.set(m.file, await uploadUnitFile(files[m.file], slugify(project.title)));
          } catch (e) {
            failed.push(`${files[m.file].name}: ${(e as Error).message}`);
          }
        }
      };
      await Promise.all(Array.from({ length: AT_ONCE }, work));
    } finally {
      setBusy(undefined);
    }
    // Nothing half done: a file that can't be stored is shown, to fix or leave out.
    if (failed.length) return setError(`${count(failed.length, "file")} couldn't be stored, so nothing was applied. ${some(failed, 3)}`);
    const parts = [plan?.changed ? `${count(plan.changed, "unit")} updated` : "", src.size ? `${count(src.size, "file")} added` : ""].filter(Boolean);
    onApply(applyFiles(filled, matches, src), parts.join(", "));
  };

  const nothing = !plan?.changed && !found?.matches.length;
  const noMatch = !!plan && !roles.includes("match");

  return (
    <DialogShell
      titleId="unit-sheet-title"
      icon={Table2}
      size="lg"
      title="Unit data and files"
      subtitle="The client's spreadsheet fills filters, numbers and cards; their images and PDFs go onto the units they belong to."
      onClose={onClose}
      busy={!!busy}
      footer={
        <>
          {busy ? <BusyNote>{busy}</BusyNote> : <span className="text-xs text-ink-48">Only filled cells change anything. Nothing is removed.</span>}
          <button type="button" className={BUTTON} onClick={onClose} disabled={!!busy}>
            Cancel
          </button>
          <button type="button" className={PRIMARY_BUTTON} disabled={nothing || !!busy} onClick={apply}>
            Apply
          </button>
        </>
      }
    >
      <Step n={1} title="Spreadsheet" hint="any columns, one row per unit">
        <FilePicker
          icon={FileSpreadsheet}
          label="Unit spreadsheet"
          hint="Excel (.xlsx) or .csv"
          accept=".xlsx,.csv"
          disabled={!!busy}
          value={book?.file}
          detail={sheet ? count(sheet.rows.length, "row") : null}
          onFiles={(f) => f[0] && read(f[0])}
        />
        {book && book.sheets.length > 1 && (
          <div className="flex items-center gap-2 text-xs text-ink-80">
            <span>Sheet</span>
            <Select
              aria-label="Sheet"
              className="w-56"
              value={String(book.at)}
              options={book.sheets.map((s, i) => ({ value: String(i), label: `${s.name} (${s.rows.length})` }))}
              onChange={(v) => {
                setBook({ ...book, at: Number(v) });
                setPicked({});
              }}
            />
          </div>
        )}
      </Step>

      {sheet && (
        <Step n={2} title="What each column is" hint="a first guess: check it">
          <ul className="divide-y divide-hairline rounded-lg border border-hairline">
            {sheet.headers.map((h, i) => (
              <li key={i} className="grid grid-cols-[1fr_210px] items-center gap-3 px-3 py-1.5">
                <span className="min-w-0">
                  <span className="block truncate text-xs font-medium text-ink">{h || `Column ${i + 1}`}</span>
                  <span className="block truncate text-[12px] text-ink-48">{some([...new Set(sheet.rows.map((r) => r[i]?.trim()).filter(Boolean))], 4) || "empty"}</span>
                </span>
                <Select aria-label={`Use of ${h || `column ${i + 1}`}`} value={roles[i]} options={options} onChange={(v) => setRole(i, v as Role)} disabled={!!busy} />
              </li>
            ))}
          </ul>
          {noMatch && <Notice tone="warn">No column matches this project&apos;s units. Choose the one with the unit IDs.</Notice>}
        </Step>
      )}

      <Step n={sheet ? 3 : 2} title="Images and PDFs" hint="optional">
        <FilePicker
          icon={FolderOpen}
          folder
          label="Folder of files"
          hint="Matched by the sheet's file columns, a unit ID in the name (C1-401.pdf) or a type (Type 3.jpg)"
          disabled={!!busy}
          value={files.length ? count(files.length, "file") : null}
          detail={found ? `${found.matches.length} belong to units` : null}
          onFiles={setFiles}
        />
      </Step>

      {error && <Notice tone="error">{error}</Notice>}

      {((plan && !noMatch) || found) && (
        <section className="space-y-2 rounded-xl border border-hairline bg-parchment/60 p-4 text-xs text-ink-80" aria-label="What will change">
          <h3 className="font-semibold text-ink">What will change</h3>
          <ul className="space-y-1">
            {plan && !noMatch && (
              <>
                <li>
                  <b className="text-ink">{count(plan.changed, "unit")}</b> updated, of {count(plan.matched.length, "unit")} in the sheet
                </li>
                {plan.fromApi.units > 0 && (
                  <li>
                    {plan.fromApi.labels.join(", ")} of {count(plan.fromApi.units, "unit")} come from the client&apos;s API, so the sheet&apos;s are not used
                  </li>
                )}
                {plan.created.map((c) => (
                  <li key={c.label}>
                    New {c.options ? "filter" : "number range"} <b className="text-ink">{c.label}</b>
                    {c.options && `: ${some(c.options, 8)}`}
                  </li>
                ))}
                {plan.added.map((c) => (
                  <li key={c.label} className="text-warning">
                    New {c.options.length === 1 ? "option" : "options"} in <b>{c.label}</b>: {some(c.options, 8)}. Check for typing mistakes.
                  </li>
                ))}
                {plan.unmatched.length > 0 && <li className="text-warning">{count(plan.unmatched.length, "row")} for units not on the map, skipped: {some(plan.unmatched)}</li>}
                {plan.ambiguous.length > 0 && <li className="text-warning">{count(plan.ambiguous.length, "row")} fit more than one unit, skipped: {some(plan.ambiguous)}</li>}
                {plan.without > 0 && <li>{count(plan.without, "unit")} not in the sheet, left as they are</li>}
              </>
            )}
            {found && (
              <>
                <li>
                  <b className="text-ink">{count(found.matches.length, "file")}</b> added to units
                  {(["sheet", "unit", "type"] as const)
                    .map((by) => [found.matches.filter((m) => m.by === by).length, { sheet: "named in the sheet", unit: "by unit ID", type: "by type" }[by]] as const)
                    .filter(([n]) => n)
                    .map(([n, text], i) => `${i ? ", " : ": "}${n} ${text}`)}
                </li>
                {found.unmatched.length > 0 && <li className="text-warning">{count(found.unmatched.length, "file")} fit no unit, left out: {some(found.unmatched, 4)}</li>}
                {found.missing.length > 0 && <li className="text-warning">{count(found.missing.length, "file")} named in the sheet but not in the folder: {some(found.missing, 4)}</li>}
              </>
            )}
          </ul>
          {!!plan?.problems.length && !noMatch && (
            <details>
              <summary className="cursor-pointer font-semibold text-warning">{count(plan.problems.length, "problem")}, those cells or rows are skipped</summary>
              <ul className="mt-1 max-h-40 space-y-0.5 overflow-y-auto">
                {plan.problems.slice(0, SHOWN).map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
                {plan.problems.length > SHOWN && <li className={HINT}>…and {plan.problems.length - SHOWN} more</li>}
              </ul>
            </details>
          )}
        </section>
      )}
    </DialogShell>
  );
}
