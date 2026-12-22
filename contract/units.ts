/**
 * Live units: a client's API response → the project's own categories and
 * values, as `dataSource.units` describes it. Every client's API is
 * different; those differences are data in the project file, not code here.
 *
 * An API item belongs to every outline (and details page) whose `unitRef`
 * equals the item's `matchBy` field. Items nothing refers to are dropped, so
 * a visitor's browser never gets the client's whole list.
 *
 * Types only from schema.ts: no zod, no network, no app imports.
 */
import type { ContractDataField, ContractProject, ContractUnitsSource } from "./schema.ts";

export interface LiveUnit {
  /** The `unitRef` it belongs to. */
  id: string;
  categories: Record<string, string>;
  values: Record<string, number>;
  /** Mapped fields with nothing to show: not sent, not readable, or held
   *  back by `showWhen`. The project's saved ones must not show instead. */
  hide?: string[];
}

/** What someone setting up the API should know. Holds no prices. */
export interface UnitsReport {
  /** Items in the response, and how many refs of the project they cover. */
  items: number;
  matched: number;
  /** Refs in the project the API has no item for. */
  missing: string[];
  /** Refs the API sent more than once (the first is used). */
  duplicates: string[];
  /** Items without a usable `matchBy` field. */
  withoutRef: number;
  /** Category → API values that are none of its options (shown as sent). */
  unknown: Record<string, string[]>;
  /** Field → matched items where it was missing or not readable. */
  unreadable: Record<string, number>;
}

/** `a.b.c` inside parsed JSON. An empty path is the whole of it. */
export function at(json: unknown, path = ""): unknown {
  let node = json;
  for (const key of path ? path.split(".") : []) {
    if (!node || typeof node !== "object" || !Object.hasOwn(node, key)) return undefined;
    node = (node as Record<string, unknown>)[key];
  }
  return node;
}

/** A unit reference as text; "" when it isn't one. */
const refOf = (v: unknown) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");

const textOf = (v: unknown) => (typeof v === "boolean" ? String(v) : refOf(v));

/** 1200, "1200" or "1,200.50"; anything else isn't a number we can trust. */
function numberOf(v: unknown): number | undefined {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v !== "string") return undefined;
  const s = v.trim();
  return /^-?(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(s) ? Number(s.replaceAll(",", "")) : undefined;
}

/** Every unit the project shows: each `unitRef`, and with `link: "id"` each
 *  outline that has data the API fills, by its own id. */
export function unitRefs(p: ContractProject, source = p.dataSource?.units): Set<string> {
  const byId = source?.link === "id" ? Object.keys(source.fields) : [];
  const refs = new Set<string>();
  const add = (x?: { unitRef?: string }) => x?.unitRef && refs.add(x.unitRef);
  for (const s of p.scenes) {
    add(s.details);
    for (const h of s.hotspots ?? []) {
      add(h);
      if (!h.unitRef && byId.some((f) => h.categories?.[f] !== undefined || h.values?.[f] !== undefined)) refs.add(h.id);
      add(h.info?.details);
    }
    for (const m of s.markers ?? []) add(m.info?.details);
  }
  return refs;
}

/** The option an API value means: by the field's `map`, else an option with
 *  that value or label (any case). Unknown → the text as sent. */
function optionOf(p: ContractProject, category: string, field: ContractDataField, text: string) {
  const options = p.categories?.[category]?.options ?? [];
  const same = (a: string) => a.toLowerCase() === text.toLowerCase();
  const mapped = field.map && Object.hasOwn(field.map, text) ? field.map[text] : Object.entries(field.map ?? {}).find(([k]) => same(k))?.[1];
  const option = options.find((o) => (mapped === undefined ? same(o.value) || same(o.label) : o.value === mapped));
  return option ? { value: option.value, known: true } : { value: mapped ?? text, known: false };
}

/** The response's items (already unpacked from `list`, all pages) as units. */
export function readUnits(p: ContractProject, source: ContractUnitsSource, items: unknown[]): { units: LiveUnit[]; report: UnitsReport } {
  const refs = unitRefs(p, source);
  const fields = Object.entries(source.fields);
  const units = new Map<string, LiveUnit>();
  const duplicates = new Set<string>();
  const unknown: Record<string, Set<string>> = {};
  const unreadable: Record<string, number> = {};
  let withoutRef = 0;

  for (const item of items) {
    const id = refOf(at(item, source.matchBy));
    if (!id) withoutRef++;
    if (!id || !refs.has(id)) continue;
    if (units.has(id)) {
      duplicates.add(id);
      continue;
    }
    const unit: LiveUnit = { id, categories: {}, values: {} };
    for (const [name, field] of fields) {
      const raw = at(item, field.from);
      if (raw === null) continue; // said to have none (a price not published): hidden, nothing to report
      if (p.categories?.[name]) {
        const text = textOf(raw);
        if (!text) {
          unreadable[name] = (unreadable[name] ?? 0) + 1;
          continue;
        }
        const option = optionOf(p, name, field, text);
        unit.categories[name] = option.value;
        if (!option.known) (unknown[name] ??= new Set()).add(text);
      } else {
        const n = numberOf(raw);
        if (n === undefined) unreadable[name] = (unreadable[name] ?? 0) + 1;
        else unit.values[name] = n;
      }
    }
    // After every field is read, so `showWhen` works in any order. A missing
    // or unknown category matches nothing: the field stays hidden.
    const read = { ...unit.categories };
    for (const [name, field] of fields) {
      const shown = Object.entries(field.showWhen ?? {}).every(([c, allowed]) => allowed.includes(read[c]));
      if (shown) continue;
      delete unit.categories[name];
      delete unit.values[name];
    }
    const hide = fields.map(([name]) => name).filter((name) => !(name in unit.categories) && !(name in unit.values));
    if (hide.length) unit.hide = hide;
    units.set(id, unit);
  }

  return {
    units: [...units.values()],
    report: {
      items: items.length,
      matched: units.size,
      missing: [...refs].filter((r) => !units.has(r)),
      duplicates: [...duplicates],
      withoutRef,
      unknown: Object.fromEntries(Object.entries(unknown).map(([k, v]) => [k, [...v]])),
      unreadable,
    },
  };
}

/** The report's problems as sentences; empty = nothing to fix. */
export function reportProblems(r: UnitsReport): string[] {
  const some = (xs: string[]) => xs.slice(0, 5).map((x) => `"${x}"`).join(", ") + (xs.length > 5 ? ` and ${xs.length - 5} more` : "");
  const out: string[] = [];
  if (!r.items) out.push("the API sent no units");
  if (r.missing.length) out.push(`no unit in the API for ${some(r.missing)}: the saved data shows`);
  if (r.withoutRef) out.push(`${r.withoutRef} item(s) without the matchBy field`);
  if (r.duplicates.length) out.push(`sent more than once: ${some(r.duplicates)} (the first is used)`);
  for (const [k, v] of Object.entries(r.unknown)) out.push(`${k}: ${some(v)} not mapped to an option, shown as sent`);
  for (const [k, n] of Object.entries(r.unreadable)) out.push(`${k}: missing or not readable on ${n} unit(s), left out`);
  return out;
}
