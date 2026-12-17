"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import type { FieldInput as Value } from "@/lib/draft";
import type { ContractTemplate } from "@/lib/templates/manifest";
import { INPUT, LABEL, LINK_MUTED } from "@/components/atoms/styles";
import { Select } from "@/components/molecules/select";

type Field = ContractTemplate["fields"][string][number];

/**
 * One template field as a form control, by its kind: text, long text, link,
 * email, phone, colour, number, choice (category / select), several choices,
 * label · value rows, JSON, yes / no. Text-like fields commit on blur, so
 * typing doesn't save on every key. Remount (`key`) when what it edits changes.
 */
export function FieldInput({ field, value, problem, onChange }: { field: Field; value: Value | undefined; problem?: string; onChange: (v: Value | undefined) => void }) {
  const label = (
    <span className={LABEL}>
      {field.label}
      {field.required && <span className="text-danger"> *</span>}
      {(field.unit || field.prefix) && <span> ({field.prefix ?? field.unit})</span>}
    </span>
  );
  const note = (problem || field.help) && <span className={`block text-[11px] leading-snug ${problem ? "text-danger" : "text-ink-48"}`}>{problem ?? field.help}</span>;
  return (
    <div className="space-y-1">
      {label}
      <Control field={field} value={value} invalid={!!problem} onChange={onChange} />
      {note}
    </div>
  );
}

function Control({ field, value, invalid, onChange }: { field: Field; value: Value | undefined; invalid: boolean; onChange: (v: Value | undefined) => void }) {
  const border = invalid ? "ring-1 ring-danger/60" : "";
  switch (field.kind) {
    case "category":
    case "select":
      return (
        <Select
          value={typeof value === "string" ? value : ""}
          onChange={(v) => onChange(v || undefined)}
          options={[{ value: "", label: field.required ? "Select…" : "— none —" }, ...(field.options ?? []).map((o) => ({ value: o.value, label: o.label }))]}
          aria-label={field.label}
        />
      );
    case "multi": {
      const set = new Set(Array.isArray(value) ? value.filter((x): x is string => typeof x === "string") : []);
      return (
        <span className="flex flex-wrap gap-x-3 gap-y-1">
          {(field.options ?? []).map((o) => (
            <label key={o.value} className="inline-flex items-center gap-1.5 text-xs">
              <input
                type="checkbox"
                checked={set.has(o.value)}
                onChange={(e) => {
                  const next = new Set(set);
                  if (e.target.checked) next.add(o.value);
                  else next.delete(o.value);
                  onChange(next.size ? [...next] : undefined);
                }}
              />
              {o.label}
            </label>
          ))}
        </span>
      );
    }
    case "boolean":
      return <input type="checkbox" aria-label={field.label} checked={value === true} onChange={(e) => onChange(e.target.checked || undefined)} />;
    case "color":
      return (
        <span className="flex items-center gap-2">
          <input type="color" aria-label={field.label} value={typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"} onChange={(e) => onChange(e.target.value)} className="h-7 w-10 cursor-pointer rounded border border-hairline" />
          <Text aria-label={`${field.label} (hex)`} value={typeof value === "string" ? value : ""} className={`${INPUT} ${border} font-mono`} onCommit={(v) => onChange(v || undefined)} placeholder="#0f4c5c" />
        </span>
      );
    case "value":
    case "number":
      return (
        <Text
          aria-label={field.label}
          value={value === undefined ? "" : String(value)}
          inputMode="decimal"
          className={`${INPUT} ${border}`}
          placeholder={field.min !== undefined ? `at least ${field.min}` : undefined}
          onCommit={(v) => {
            const n = Number(v.replace(",", "."));
            onChange(v.trim() === "" ? undefined : Number.isFinite(n) ? n : v);
          }}
        />
      );
    case "rows":
      return <Rows value={Array.isArray(value) ? value.filter((r): r is { label: string; value: string } => typeof r === "object") : []} onChange={(rows) => onChange(rows.length ? rows : undefined)} />;
    case "longtext":
    case "json":
      return (
        <Text
          multiline
          aria-label={field.label}
          value={typeof value === "string" ? value : ""}
          className={`${INPUT} ${border} min-h-20 py-1.5 ${field.kind === "json" ? "font-mono text-[11px]" : ""}`}
          placeholder={field.kind === "json" ? field.help : undefined}
          onCommit={(v) => onChange(v.trim() ? v : undefined)}
        />
      );
    default:
      return (
        <Text
          aria-label={field.label}
          value={typeof value === "string" ? value : value === undefined ? "" : String(value)}
          type={field.kind === "email" ? "email" : field.kind === "url" ? "url" : field.kind === "tel" ? "tel" : "text"}
          className={`${INPUT} ${border}`}
          placeholder={field.kind === "url" ? "https://…" : typeof field.default === "string" ? field.default : undefined}
          onCommit={(v) => onChange(v.trim() ? v.trim() : undefined)}
        />
      );
  }
}

/** A text input / area that commits on blur (and Enter for one line). */
function Text({ value, onCommit, multiline, className, ...rest }: { value: string; onCommit: (v: string) => void; multiline?: boolean; className: string; placeholder?: string; type?: string; inputMode?: "decimal"; "aria-label"?: string }) {
  const [draft, setDraft] = useState(value);
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    setDraft(value);
  }
  const commit = () => draft !== value && onCommit(draft);
  if (multiline) return <textarea className={className} value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={commit} placeholder={rest.placeholder} aria-label={rest["aria-label"]} />;
  return <input className={className} value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && commit()} {...rest} />;
}

/** Label · value rows (key facts). */
function Rows({ value, onChange }: { value: { label: string; value: string }[]; onChange: (rows: { label: string; value: string }[]) => void }) {
  const set = (i: number, patch: Partial<{ label: string; value: string }>) => onChange(value.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  return (
    <span className="block space-y-1">
      {value.map((r, i) => (
        <span key={i} className="flex items-center gap-1.5">
          <Text aria-label="Label" value={r.label} className={INPUT} placeholder="Label" onCommit={(v) => set(i, { label: v })} />
          <Text aria-label="Value" value={r.value} className={INPUT} placeholder="Value" onCommit={(v) => set(i, { value: v })} />
          <button type="button" aria-label="Remove row" className="text-ink-48 hover:text-danger" onClick={() => onChange(value.filter((_, n) => n !== i))}>
            <X className="size-3.5" />
          </button>
        </span>
      ))}
      <button type="button" className={`${LINK_MUTED} inline-flex items-center gap-1`} onClick={() => onChange([...value, { label: "", value: "" }])}>
        <Plus className="size-3" /> Add row
      </button>
    </span>
  );
}
