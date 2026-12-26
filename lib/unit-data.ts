/**
 * Unit data: status, price and area changed without the editor, laid over a
 * project in the application's (contract) format. Pure, so it is tested directly.
 */
import type { ContractProject } from "@/contract/schema.ts";
import { STATUS_COLORS } from "./plot-details.ts";
import { keyOf, unitFinder, type Unit } from "./unit-sheet.ts";

export interface UnitValues {
  status?: string | null;
  price?: number | null;
  area?: number | null;
  /** More lines for the details card: label → text. */
  extra?: Record<string, string> | null;
}
export interface ListedUnit {
  id: string;
  label: string;
  scene: string;
  status?: string;
  price?: number;
  area?: number;
}

type Scene = ContractProject["scenes"][number];
type Hotspot = NonNullable<Scene["hotspots"]>[number];
type Categories = NonNullable<ContractProject["categories"]>;

const NUMBERS = { price: { label: "Price" }, area: { label: "Plot area", unit: "m²" } };
const same = (a: string, b: string) => keyOf(a) === keyOf(b);

/** The statuses to choose from: the project's own, else the usual ones. */
export function statusOptions(p: ContractProject): { value: string; label: string }[] {
  const own = p.categories?.status?.options;
  return own?.length ? own.map(({ value, label }) => ({ value, label })) : Object.keys(STATUS_COLORS).map((s) => ({ value: s.toLowerCase(), label: s }));
}

/** An outline that only opens another scene isn't a unit. */
const isUnit = (h: Hotspot) => !!(h.unitRef || h.categories || h.values || !h.link);

/** Every unit once, with what the project itself says about it. */
export function listUnits(p: ContractProject): ListedUnit[] {
  const out = new Map<string, ListedUnit>();
  const statuses = statusOptions(p);
  for (const scene of p.scenes)
    for (const h of scene.hotspots ?? []) {
      const id = h.unitRef ?? h.id;
      if (!isUnit(h) || out.has(id)) continue;
      const status = h.categories?.status;
      out.set(id, { id, label: h.label ?? h.id, scene: scene.title, status: statuses.find((s) => s.value === status)?.label ?? status, price: h.values?.price, area: h.values?.area });
    }
  return [...out.values()];
}

/** The option for this status in `category`, adding it when there is none. */
function optionFor(categories: Categories, category: string, status: string): string {
  const found = categories[category]!.options.find((o) => same(o.value, status) || same(o.label, status));
  if (found) return found.value;
  const known = Object.keys(STATUS_COLORS).find((s) => same(s, status));
  const value = keyOf(status) || "status";
  categories[category] = { ...categories[category]!, options: [...categories[category]!.options, { value, label: known ?? status, ...(known && { color: STATUS_COLORS[known] }) }] };
  return value;
}

const isStatusName = (label: string) => Object.keys(STATUS_COLORS).some((s) => same(s, label));

function withUnit(h: Hotspot, unit: UnitValues, p: ContractProject, categories: Categories): Hotspot {
  const next: Hotspot = { ...h, categories: { ...h.categories }, values: { ...h.values } };
  const rows: Record<string, string> = { ...unit.extra };
  if (unit.status) {
    categories.status ??= { label: "Status", options: [] };
    next.categories!.status = optionFor(categories, "status", unit.status);
    rows.Status = categories.status.options.find((o) => o.value === next.categories!.status)!.label;
    // A project made here colours its outlines by "category": when that is a status, it follows.
    const coloured = categories.category?.options.find((o) => o.value === next.categories!.category);
    if (coloured && isStatusName(coloured.label)) next.categories!.category = optionFor(categories, "category", unit.status);
  }
  for (const key of ["price", "area"] as const) if (typeof unit[key] === "number") next.values![key] = unit[key]!;
  // What the client's settings hold back (a sold unit's price) stays held back.
  for (const [name, field] of Object.entries(p.dataSource?.units?.fields ?? {})) {
    const shown = Object.entries(field.showWhen ?? {}).every(([c, allowed]) => allowed.includes(next.categories![c]));
    if (!shown) {
      delete next.values![name];
      delete next.categories![name];
    }
  }
  if (h.info?.rows || unit.extra) {
    const text = (key: "price" | "area") => (typeof next.values![key] === "number" ? next.values![key]!.toLocaleString("en") : undefined);
    if (unit.price != null && h.info?.rows?.some((r) => r.label === "Price") && text("price")) rows.Price = text("price")!;
    if (unit.area != null && h.info?.rows?.some((r) => r.label === "Plot area") && text("area")) rows["Plot area"] = `${text("area")} m²`;
    const had = h.info?.rows ?? [];
    // "Status" is only rewritten where the card already had it; extra lines are added.
    const merged = had.map((r) => (r.label in rows ? { ...r, value: rows[r.label] } : r));
    const added = Object.entries(unit.extra ?? {}).filter(([label]) => !had.some((r) => r.label === label));
    next.info = { ...h.info, rows: [...merged, ...added.map(([label, value]) => ({ label, value }))] };
  }
  if (!Object.keys(next.categories!).length) delete next.categories;
  if (!Object.keys(next.values!).length) delete next.values;
  return next;
}

/** The project with the unit data over it; the same object when there is none. */
export function applyUnitData(p: ContractProject, units: Map<string, UnitValues>): ContractProject {
  if (!units.size) return p;
  const categories: Categories = { ...p.categories };
  const used = new Set<"price" | "area">();
  const scenes = p.scenes.map((scene) => ({
    ...scene,
    ...(scene.hotspots && {
      hotspots: scene.hotspots.map((h) => {
        const unit = units.get(h.id) ?? (h.unitRef ? units.get(h.unitRef) : undefined);
        if (!unit) return h;
        for (const key of ["price", "area"] as const) if (typeof unit[key] === "number") used.add(key);
        return withUnit(h, unit, p, categories);
      }),
    }),
  }));
  const values = { ...p.values };
  for (const key of used) values[key] ??= NUMBERS[key];
  return { ...p, scenes, ...(Object.keys(categories).length && { categories }), ...(Object.keys(values).length && { values }) };
}

const COLUMNS: Record<"id" | "status" | "price" | "area", string[]> = {
  id: ["hotspot-id", "hotspotid", "unit-id", "unit", "unit-no", "unit-number", "plot", "plot-id", "plotid", "plot-no", "md-plot-id", "id"],
  status: ["status", "availability", "unit-status"],
  price: ["price", "selling-price", "total-price", "list-price"],
  area: ["area", "plot-area", "md-plot-area", "plot-size", "size"],
};

export interface UnitSheetPlan {
  changes: ({ id: string } & UnitValues)[];
  /** Rows that name no unit of the project. */
  unknown: string[];
  problems: string[];
  /** Columns that were not read. */
  ignored: string[];
}

/** "AED 2,370,000" or "74.3 m²" → the number; null when there is none (never a guess). */
function numberIn(cell: string): number | null {
  const digits = /^(?:[A-Z]{3}\s*)?(\d[\d,]*(?:\.\d+)?)\s*(?:m²|m2|sqm)?$/i.exec(cell)?.[1];
  return digits ? Number(digits.replaceAll(",", "")) : null;
}

/** A sheet of units: which unit each row is, and its new status, price and area. Empty cells change nothing. */
export function planUnitSheet(headers: string[], rows: string[][], p: ContractProject): UnitSheetPlan {
  const column = (names: string[]) => names.map((n) => headers.findIndex((h) => keyOf(h) === n)).find((i) => i >= 0) ?? -1;
  const at = { id: column(COLUMNS.id), status: column(COLUMNS.status), price: column(COLUMNS.price), area: column(COLUMNS.area) };
  const read = Object.values(at);
  const plan: UnitSheetPlan = { changes: [], unknown: [], problems: [], ignored: headers.filter((h, i) => h.trim() && !read.includes(i)) };
  if (at.id < 0) return { ...plan, problems: ["No column names the unit: call it “Unit” or “Plot”"] };
  if (at.status < 0 && at.price < 0 && at.area < 0) return { ...plan, problems: ["No Status, Price or Area column"] };

  const units = new Map<string, Unit>();
  for (const scene of p.scenes)
    for (const h of scene.hotspots ?? []) {
      const id = h.unitRef ?? h.id;
      const unit = units.get(id) ?? { id, labels: [], refs: [h.id], data: true };
      if (h.label && !unit.labels.includes(h.label)) unit.labels.push(h.label);
      units.set(id, unit);
    }
  const find = unitFinder([...units.values()]);
  const statuses = statusOptions(p);
  const seen = new Set<string>();

  for (const row of rows) {
    const named = (row[at.id] ?? "").trim();
    if (!named) continue;
    const id = find(named);
    if (!id || id === "ambiguous") {
      if (id) plan.problems.push(`“${named}” is the name of more than one unit`);
      else plan.unknown.push(named);
      continue;
    }
    if (seen.has(id)) {
      plan.problems.push(`“${named}” is in the sheet more than once (the first is used)`);
      continue;
    }
    seen.add(id);
    const change: { id: string } & UnitValues = { id };
    const status = (row[at.status] ?? "").trim();
    if (status) {
      const known = statuses.find((s) => same(s.value, status) || same(s.label, status));
      if (known) change.status = known.label;
      else plan.problems.push(`${named}: “${status}” isn't a status of this project`);
    }
    for (const key of ["price", "area"] as const) {
      const cell = (row[at[key]] ?? "").trim();
      if (!cell) continue;
      const n = numberIn(cell);
      if (n !== null) change[key] = n;
      else plan.problems.push(`${named}: “${cell}” isn't a number`);
    }
    if (Object.keys(change).length > 1) plan.changes.push(change);
  }
  return plan;
}

/** Addresses this server must never call for a project: itself and private networks. */
export function isPrivateAddress(ip: string): boolean {
  const v4 = /^(?:::ffff:)?(\d+)\.(\d+)\.\d+\.\d+$/i.exec(ip);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) || a >= 224;
  }
  // IPv6: only public global unicast (2000::/3).
  return !/^[23][0-9a-f]{3}:/i.test(ip);
}
