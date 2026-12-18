"use client";

import { Download, FileSpreadsheet } from "lucide-react";
import { useRef, useState } from "react";
import { applySheet, blankSheet, type ImportResult } from "@/lib/draft-import";
import type { Draft, DraftEntity } from "@/lib/draft";
import type { ContractTemplate } from "@/lib/templates/manifest";
import { BUTTON, HINT, PRIMARY_BUTTON } from "@/components/atoms/styles";
import { Spinner } from "@/components/atoms/spinner";
import { Notice } from "@/components/molecules/notice";

/**
 * Fill the hierarchy from the client's spreadsheet: download the blank
 * sheet (one column per level and per field), read the filled one, see what
 * it adds / updates and what's wrong, then apply. Merges, never wipes.
 */
export function SheetImport({ template, draft, onApply }: { template: ContractTemplate; draft: Draft; onApply: (entities: DraftEntity[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<ImportResult & { name: string; headers: string[]; rows: string[][] }>();

  const read = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(undefined);
    setResult(undefined);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch(`/api/drafts/${draft.id}/sheet`, { method: "POST", body });
      const data = (await res.json()) as { headers?: string[]; rows?: string[][]; error?: string };
      if (!res.ok || !data.headers || !data.rows) throw new Error(data.error ?? `Couldn't read it (${res.status})`);
      setResult({ ...applySheet(template, draft, data.headers, data.rows), name: file.name, headers: data.headers, rows: data.rows });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([blankSheet(template)], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${template.id}-units.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-2 rounded-lg border border-dashed border-hairline p-3">
      <div className="flex flex-wrap items-center gap-2">
        <FileSpreadsheet className="size-4 text-ink-48" aria-hidden />
        <span className="text-xs font-medium text-ink">From a spreadsheet</span>
        <span className="flex-1" />
        <button type="button" className={BUTTON} onClick={download}>
          <Download className="size-3.5" aria-hidden />
          Blank sheet
        </button>
        <input ref={input} type="file" className="sr-only" accept=".xlsx,.csv,text/csv" aria-label="Spreadsheet to import" onChange={(e) => read(e.target.files?.[0])} />
        <button type="button" className={BUTTON} disabled={busy} onClick={() => input.current?.click()}>
          {busy ? <Spinner className="size-3.5" /> : <FileSpreadsheet className="size-3.5" aria-hidden />}
          Import .xlsx / .csv
        </button>
      </div>
      <p className={HINT}>
        One row per item, a column per level ({template.levels.map((l) => l.label).join(", ")}) to place it and a column per field. Items with the same name in the same place are updated; only
        filled cells change anything.
      </p>
      {error && <Notice tone="error">{error}</Notice>}
      {result && (
        <div className="space-y-2">
          <Notice tone={result.problems.length ? "warn" : "info"}>
            {result.name}: {result.added} new, {result.updated} updated
            {result.problems.length > 0 && `, ${result.problems.length} problem${result.problems.length > 1 ? "s" : ""} (those cells are skipped)`}
            {result.ignored.length > 0 && `. Columns not used: ${result.ignored.join(", ")}`}.
          </Notice>
          {result.problems.length > 0 && (
            <ul className="max-h-40 space-y-0.5 overflow-y-auto text-[12px] text-ink-80">
              {result.problems.slice(0, 100).map((p, i) => (
                <li key={i}>{p}</li>
              ))}
              {result.problems.length > 100 && <li className={HINT}>…and {result.problems.length - 100} more</li>}
            </ul>
          )}
          <span className="flex gap-2">
            <button
              type="button"
              className={PRIMARY_BUTTON}
              disabled={!result.added && !result.updated}
              onClick={() => {
                // Against the draft as it is now (it may have changed since the preview).
                onApply(applySheet(template, draft, result.headers, result.rows).entities);
                setResult(undefined);
              }}
            >
              Apply
            </button>
            <button type="button" className={BUTTON} onClick={() => setResult(undefined)}>
              Cancel
            </button>
          </span>
        </div>
      )}
    </div>
  );
}
