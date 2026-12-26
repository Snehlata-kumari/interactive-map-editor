"use client";

import { EMPTY_PICKER } from "@/lib/colours";
import { Checkbox } from "@/components/atoms/checkbox";
import { Plus, X } from "lucide-react";
import { useContext, useId, useState } from "react";
import type { FieldInput as Value } from "@/lib/draft";
import type { ContractTemplate } from "@/lib/templates/manifest";
import { ICON_ACTION_DANGER, LABEL, LINK_MUTED } from "@/components/atoms/styles";
import { Select } from "@/components/molecules/select";
import { FORM_INPUT, placeholderFor, ShowMissing } from "./form-ui";

type Field = ContractTemplate["fields"][string][number];

/**
 * One template field as a form control, by its kind: text, long text, link,
 * email, phone, colour, number, choice (category / select), several choices,
 * label · value rows, JSON, yes / no. Text-like fields commit on blur, so
 * typing doesn't save on every key. Remount (`key`) when what it edits changes.
 */
export function FieldInput({ field, value, problem, onChange }: { field: Field; value: Value | undefined; problem?: string; onChange: (v: Value | undefined) => void }) {
  const id = useId();
  const noteId = `${id}-note`;
  const [left, setLeft] = useState(false);
  const showMissing = useContext(ShowMissing);
  // "Required" waits until the field has been visited or the user asked what is missing.
  const shown = problem === "Required" && !left && !showMissing ? undefined : problem;
  const text = (
    <>
      {field.label}
      {field.required && <span className="text-danger" aria-hidden> *</span>}
      {(field.unit || field.prefix) && <span> ({field.prefix ?? field.unit})</span>}
    </>
  );
  const note = (shown || field.help) && (
    <span id={noteId} className={`block text-xs leading-snug ${shown ? "text-danger" : "text-ink-48"}`}>
      {shown ?? field.help}
    </span>
  );
  const control = <Control id={id} describedBy={note ? noteId : undefined} field={field} value={value} invalid={!!shown} onChange={onChange} />;
  return (
    <div className="space-y-1" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setLeft(true)}>
      {field.kind === "boolean" ? (
        <label htmlFor={id} className="flex min-h-8 cursor-pointer items-center gap-2 text-xs">
          {control}
          <span>{text}</span>
        </label>
      ) : (
        <>
          {/* Choices, ticks and rows are groups: they name themselves. */}
          {["category", "select", "multi", "rows"].includes(field.kind) ? (
            <span className={`block ${LABEL}`}>{text}</span>
          ) : (
            <label htmlFor={id} className={`block ${LABEL}`}>
              {text}
            </label>
          )}
          {control}
        </>
      )}
      {note}
    </div>
  );
}

function Control({ id, describedBy, field, value, invalid, onChange }: { id: string; describedBy?: string; field: Field; value: Value | undefined; invalid: boolean; onChange: (v: Value | undefined) => void }) {
  const border = invalid ? "!border-danger" : "";
  const a11y = { id, "aria-describedby": describedBy, "aria-invalid": invalid || undefined, "aria-required": field.required || undefined };
  switch (field.kind) {
    case "category":
    case "select":
      return (
        <Select
          value={typeof value === "string" ? value : ""}
          onChange={(v) => onChange(v || undefined)}
          options={[{ value: "", label: field.required ? `Choose ${field.label.toLowerCase()}…` : "— none —" }, ...(field.options ?? []).map((o) => ({ value: o.value, label: o.label }))]}
          aria-label={field.label}
        />
      );
    case "multi": {
      const set = new Set(Array.isArray(value) ? value.filter((x): x is string => typeof x === "string") : []);
      return (
        <span className="flex flex-wrap gap-x-3 gap-y-1">
          {(field.options ?? []).map((o) => (
            <label key={o.value} className="inline-flex items-center gap-1.5 text-xs">
              <Checkbox
                checked={set.has(o.value)}
                onCheckedChange={(isOn) => {
                  const next = new Set(set);
                  if (isOn === true) next.add(o.value);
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
      return <Checkbox {...a11y} checked={value === true} onCheckedChange={(isOn) => onChange(isOn === true || undefined)} />;
    case "color":
      return (
        <span className="flex items-center gap-2">
          <input type="color" aria-label={`${field.label} (picker)`} value={typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : EMPTY_PICKER} onChange={(e) => onChange(e.target.value)} className="h-8 w-10 cursor-pointer rounded border border-hairline" />
          <Text {...a11y} value={typeof value === "string" ? value : ""} className={`${FORM_INPUT} ${border} font-mono`} onCommit={(v) => onChange(v || undefined)} placeholder={placeholderFor(field)} />
        </span>
      );
    case "value":
    case "number":
      return (
        <Text
          {...a11y}
          value={value === undefined ? "" : String(value)}
          inputMode="decimal"
          className={`${FORM_INPUT} ${border}`}
          placeholder={field.min ? `at least ${field.min}` : placeholderFor(field)}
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
          {...a11y}
          value={typeof value === "string" ? value : ""}
          className={`${FORM_INPUT} ${border} !h-auto min-h-20 py-1.5 ${field.kind === "json" ? "font-mono text-xs" : ""}`}
          placeholder={placeholderFor(field)}
          onCommit={(v) => onChange(v.trim() ? v : undefined)}
        />
      );
    default:
      return (
        <Text
          {...a11y}
          value={typeof value === "string" ? value : value === undefined ? "" : String(value)}
          type={field.kind === "email" ? "email" : field.kind === "url" ? "url" : field.kind === "tel" ? "tel" : "text"}
          className={`${FORM_INPUT} ${border}`}
          placeholder={placeholderFor(field)}
          onCommit={(v) => onChange(v.trim() ? v.trim() : undefined)}
        />
      );
  }
}

/** A text input / area that commits on blur (and Enter for one line). */
function Text({ value, onCommit, multiline, className, ...rest }: { value: string; onCommit: (v: string) => void; multiline?: boolean; className: string; placeholder?: string; type?: string; inputMode?: "decimal"; id?: string; "aria-label"?: string; "aria-describedby"?: string; "aria-invalid"?: boolean; "aria-required"?: boolean }) {
  const [draft, setDraft] = useState(value);
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    setDraft(value);
  }
  const commit = () => draft !== value && onCommit(draft);
  if (multiline) return <textarea className={className} value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={commit} {...rest} />;
  return <input className={className} value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && commit()} {...rest} />;
}

/** Label · value rows (key facts). */
function Rows({ value, onChange }: { value: { label: string; value: string }[]; onChange: (rows: { label: string; value: string }[]) => void }) {
  const set = (i: number, patch: Partial<{ label: string; value: string }>) => onChange(value.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  return (
    <span className="block space-y-1">
      {value.map((r, i) => (
        <span key={i} className="flex items-center gap-1.5">
          <Text aria-label="Label" value={r.label} className={FORM_INPUT} placeholder="e.g. Completion" onCommit={(v) => set(i, { label: v })} />
          <Text aria-label="Value" value={r.value} className={FORM_INPUT} placeholder="e.g. Q4 2027" onCommit={(v) => set(i, { value: v })} />
          <button type="button" aria-label="Remove row" className={ICON_ACTION_DANGER} onClick={() => onChange(value.filter((_, n) => n !== i))}>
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
