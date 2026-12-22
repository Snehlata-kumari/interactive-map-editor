/**
 * Units (and the buildings / floors above them) from a client's spreadsheet
 * into a draft. One row per item: a name column per level ("Building",
 * "Floor", "Residence") places it, the other columns are its level's data
 * by field label or id ("Residence type", "Total area"). Existing items are
 * found by name under the same parent and updated; new ones are added with
 * the usual stable ids. Only filled cells change anything: merging, never
 * wiping. Pure (the server only reads the file: lib/sheet.ts).
 */
import { childLevels, entityId, fieldIssue, type Draft, type DraftEntity } from "./draft";
import type { ContractTemplate } from "./templates/manifest";

type Field = ContractTemplate["fields"][string][number];

/** The standard sheet's first column (client-kit/SPREADSHEET.md). */
export const UNIT_ID = "Unit ID";

export interface Column {
  header: string;
  level: string;
  /** None: the level's name column. */
  field?: Field;
}

export interface ImportResult {
  entities: DraftEntity[];
  added: number;
  updated: number;
  /** "Row 12: Status “Booked” is not one of Available, Reserved, Sold". */
  problems: string[];
  /** Headers that match nothing (ignored). */
  ignored: string[];
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** The columns a sheet for this template can have, in order: the headers of the blank sheet. */
export function sheetColumns(t: ContractTemplate): Column[] {
  const labels = new Map<string, number>();
  for (const l of t.levels) for (const f of t.fields[l.type] ?? []) labels.set(norm(f.label), (labels.get(norm(f.label)) ?? 0) + 1);
  return t.levels.flatMap((l) => [
    { header: l.label, level: l.type },
    // A field named like its own level ("Floor" on a floor) is its "Floor number";
    // one used on two levels (or named like another level) gets its level in front.
    ...(t.fields[l.type] ?? []).map((f) => ({
      header:
        norm(f.label) === norm(l.label)
          ? `${f.label} ${f.kind === "value" || f.kind === "number" ? "number" : "value"}`
          : (labels.get(norm(f.label)) ?? 0) > 1 || t.levels.some((x) => norm(x.label) === norm(f.label))
            ? `${l.label} ${f.label.toLowerCase()}`
            : f.label,
      level: l.type,
      field: f,
    })),
  ]);
}

/** The blank sheet as CSV: the header row. */
export const blankSheet = (t: ContractTemplate) => sheetColumns(t).map((c) => (/[",]/.test(c.header) ? `"${c.header.replace(/"/g, '""')}"` : c.header)).join(",") + "\n";

/** Each header's column (by header, level label / type, field label / id), or
 *  undefined. Each column is taken once: a second "Floor" header gets the
 *  floor's number field when the first took its name. */
export function matchHeaders(t: ContractTemplate, headers: string[]): (Column | undefined)[] {
  const cols = sheetColumns(t);
  const used = new Set<Column>();
  return headers.map((h) => {
    const n = norm(h);
    const candidates = [
      ...cols.filter((c) => norm(c.header) === n),
      ...cols.filter((c) => !c.field && norm(c.level) === n),
      ...cols.filter((c) => c.field && (norm(c.field.label) === n || norm(c.field.id) === n)),
    ];
    const c = candidates.find((x) => !used.has(x));
    if (c) used.add(c);
    return c;
  });
}

/** A cell as the field's value, or a problem. */
function cellValue(f: Field, raw: string): { value?: string | number; problem?: string } {
  if (f.kind === "category") {
    const o = f.options?.find((x) => norm(x.value) === norm(raw) || norm(x.label) === norm(raw));
    if (!o) return { problem: `${f.label} “${raw}” is not one of ${(f.options ?? []).map((x) => x.label).join(", ")}` };
    return { value: o.value };
  }
  const n = Number(raw.replace(/[\s,](?=\d{3}\b)/g, "").replace(",", "."));
  const problem = fieldIssue(f, Number.isFinite(n) ? n : raw);
  return problem ? { problem: `${f.label} “${raw}”: ${problem.toLowerCase()}` } : { value: n };
}

export function applySheet(t: ContractTemplate, d: Draft, headers: string[], rows: string[][]): ImportResult {
  const cols = matchHeaders(t, headers);
  const refAt = headers.findIndex((h) => norm(h) === norm(UNIT_ID));
  const ignored = headers.filter((h, i) => h.trim() && !cols[i] && i !== refAt);
  const problems: string[] = [];
  const refs = new Map(d.entities.flatMap((e) => (e.ref ? [[e.ref, e.id] as const] : [])));
  const entities = d.entities.map((e) => ({ ...e }));
  const taken = new Set(entities.map((e) => e.id));
  const touched = new Set<string>();
  const before = new Set(entities.map((e) => e.id));
  const named = t.levels.filter((l) => cols.some((c) => c && !c.field && c.level === l.type));
  if (!named.length) return { entities: d.entities, added: 0, updated: 0, problems: [`No column names a ${t.levels.map((l) => l.label).join(", ")}: nothing to place the rows by`], ignored };

  rows.forEach((row, r) => {
    const at = `Row ${r + 2}`;
    let parent: DraftEntity | undefined;
    const placed = new Map<string, DraftEntity>();
    for (const l of named) {
      const label = row[cols.findIndex((c) => c && !c.field && c.level === l.type)]?.trim();
      if (!label) continue;
      if (!childLevels(t, parent?.type).some((x) => x.type === l.type)) {
        problems.push(`${at}: a ${l.label.toLowerCase()} needs a ${childLevels(t, parent?.type)[0]?.label.toLowerCase() ?? "place"} column filled before it`);
        return;
      }
      let e = entities.find((x) => x.type === l.type && x.parent === parent?.id && norm(x.label) === norm(label));
      if (!e) {
        e = { id: entityId(l.type, label, taken, parent?.id), type: l.type, label, parent: parent?.id };
        taken.add(e.id);
        entities.push(e);
      }
      placed.set(l.type, e);
      parent = e;
    }
    if (!placed.size) return; // an empty row
    // The ID is the row's own item's: the deepest level it names.
    const ref = refAt < 0 ? "" : (row[refAt]?.trim() ?? "");
    if (ref && parent) {
      if (refs.has(ref) && refs.get(ref) !== parent.id) problems.push(`${at}: ${UNIT_ID} “${ref}” is used twice`);
      else if (parent.ref !== ref) {
        parent.ref = ref;
        refs.set(ref, parent.id);
        touched.add(parent.id);
      }
    }
    cols.forEach((c, i) => {
      const raw = row[i]?.trim();
      if (!c?.field || !raw) return;
      const e = placed.get(c.level);
      if (!e) return void problems.push(`${at}: ${c.header} given, but no ${t.levels.find((l) => l.type === c.level)?.label.toLowerCase()} on the row`);
      const { value, problem } = cellValue(c.field, raw);
      if (problem) return void problems.push(`${at}: ${problem}`);
      const key = c.field.kind === "category" ? "categories" : "values";
      const before = e[key]?.[c.field.id];
      if (before === value) return;
      if (key === "categories") e.categories = { ...e.categories, [c.field.id]: value as string };
      else e.values = { ...e.values, [c.field.id]: value as number };
      touched.add(e.id);
    });
  });
  return {
    entities,
    added: entities.filter((e) => !before.has(e.id)).length,
    updated: [...touched].filter((id) => before.has(id)).length,
    problems,
    ignored,
  };
}
