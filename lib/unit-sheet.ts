/**
 * Any client's spreadsheet onto a contract project's units: the user says
 * which column names the unit and what each other column is (a filter, a
 * range, a line on the card, a file name). Cells are read by the same rules
 * as a client's live API (contract/units.ts), so a sheet and an API agree.
 *
 * The client's live API is the source of truth: for a unit linked to it
 * (`unitRef`), what `dataSource` fills is never taken from a sheet.
 *
 * Only filled cells change anything; nothing is ever removed. A unit's
 * outlines on several scenes (façade, floor plan) all get its data. Pure: the
 * dialog shows the plan, then applies it as one undo step.
 */
import type { ContractProject } from "@/contract/schema.ts";
import { readUnits } from "@/contract/units.ts";
import { same } from "./contract-adapter";
import type { Category, ContractPart, Project, Scene, Shape } from "./types";

/** What a column is. `category:<id>` / `value:<id>` = one the project has. */
export type Role = "skip" | "match" | "row" | "file" | "new-filter" | "new-range" | `category:${string}` | `value:${string}`;

/** More different texts than this isn't something to filter by. */
export const MAX_OPTIONS = 40;
/** For new options of a category that has colours. */
const PALETTE = ["#5B7FD6", "#D97757", "#4BA3A3", "#A06CD5", "#C9A227", "#5F9E6E", "#CC6699", "#7A8CA3"];
const FILE_CELL = /^[^\n]*\.(png|jpe?g|webp|avif|gif|pdf|mp4|webm|glb)$/i;

/** Lower case, without accents: "Façade" → "facade". */
const fold = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
/** An option however it is spaced: "Type1", "type-1" and "Type 1" are the same. */
const loose = (s: string) => fold(s).replace(/[\s_-]+/g, "");
/** Text as a comparable key: "MT07 V6/020" and "mt07-v6-020" are the same. */
export const keyOf = (s: string) => fold(s).replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
const slug = (s: string) => s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "column";
/** A cell as shown; whole numbers without the ".0" some exports add. */
const clean = (s: string | undefined) => (s ?? "").trim().replace(/\s+/g, " ").replace(/^(-?\d+)\.0+$/, "$1");
/** A header as a label: "Corner_Units" → "Corner units", "Total_GFA" → "Total GFA". */
const labelOf = (header: string) => {
  const h = clean(header);
  if (!h.includes("_")) return h;
  const words = h.split(/_+/).filter(Boolean).map((w) => (w.length > 1 && w === w.toUpperCase() ? w : w.toLowerCase())).join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};
const YES_NO: Record<string, string> = { "0": "No", "1": "Yes", n: "No", y: "Yes", no: "No", yes: "Yes", false: "No", true: "Yes" };
/** 1, 2, 3… down the sheet: a row number, not data. */
const isSerial = (cells: string[]) => cells.length > 2 && cells.every((c, i) => Number(c) === Number(cells[0]) + i);

const NUMBER = /^(?:\p{Sc}\s*|[A-Z]{3}\s+|Dhs?\.?\s*)?(-?\d[\d,]*(?:\.\d+)?)\s*(?:\p{Sc}|[A-Z]{3}|%|m²|m2|sqm|sq\.?\s?m|ft²|ft2|sq\.?\s?ft)?$/iu;
/** "AED 2,370,000", "74.3 m²" → the number as text; anything else unchanged. */
const numberText = (s: string) => NUMBER.exec(s)?.[1] ?? s;
const isNumber = (s: string) => NUMBER.test(s);

/** One unit: every outline with its id. */
export interface Unit {
  id: string;
  labels: string[];
  refs: string[];
  /** Has data of its own (not just a floor or building outline). */
  data: boolean;
}

export function unitsOf(project: Project): Unit[] {
  const units = new Map<string, Unit>();
  for (const scene of project.scenes)
    for (const s of scene.shapes) {
      if (s.kind !== "polygon") continue;
      const u = units.get(s.id) ?? { id: s.id, labels: [], refs: [], data: false };
      if (s.label && !u.labels.includes(s.label)) u.labels.push(s.label);
      if (s.data?.unitRef && !u.refs.includes(s.data.unitRef)) u.refs.push(s.data.unitRef);
      u.data ||= !!(s.data?.categories || s.data?.values);
      units.set(s.id, u);
    }
  return [...units.values()];
}

/** Text → unit, by id, then the client's reference, then a label only one unit has. */
export function unitFinder(units: Unit[]): (text: string) => string | "ambiguous" | undefined {
  const maps = [new Map<string, string>(), new Map<string, string>(), new Map<string, string>()];
  const add = (m: Map<string, string>, text: string, id: string) => {
    const k = keyOf(text);
    if (k) m.set(k, m.has(k) && m.get(k) !== id ? "ambiguous" : id);
  };
  for (const u of units) {
    add(maps[0], u.id, u.id);
    for (const r of u.refs) add(maps[1], r, u.id);
    for (const l of u.labels) add(maps[2], l, u.id);
  }
  return (text) => {
    const k = keyOf(text);
    for (const m of maps) if (m.has(k)) return m.get(k);
    return undefined;
  };
}

/** The definition a header names: exactly ("Sellable area"), else at its end ("Unit status"). */
function named<T extends { label: string }>(header: string, all: [string, T][]): [string, T] | undefined {
  // The standard sheet's "Floor number" is the project's "Floor".
  const h = keyOf(header.replace(/\(.*?\)/g, "")).replace(/-(number|value)$/, "");
  const keys = ([id, d]: [string, T]) => [keyOf(d.label), keyOf(id)];
  return all.find((d) => keys(d).includes(h)) ?? all.find((d) => keys(d).some((k) => h.endsWith(`-${k}`)));
}

/** A first guess at every column, for the user to correct. */
export function suggestRoles(project: Project, headers: string[], rows: string[][], levelLabels: string[] = []): Role[] {
  const find = unitFinder(unitsOf(project));
  const cells = headers.map((_, i) => rows.map((r) => clean(r[i])).filter(Boolean));
  const hits = cells.map((c) => new Set(c.map(find).filter((x) => x && x !== "ambiguous")).size);
  const best = Math.max(0, ...hits);
  const match = best > 0 ? hits.indexOf(best) : -1;
  const cardRows = new Set(project.scenes.flatMap((s) => s.shapes.flatMap((x) => Object.keys(x.info ?? {}).map(keyOf))));
  // Two columns may fill one filter ("Villa status", "Apartment status"), when no row has both.
  const taken = new Map<Role, number[]>();
  const shared = (r: Role, i: number, otherwise: Role): Role => {
    const others = taken.get(r) ?? [];
    if (rows.some((row) => clean(row[i]) && others.some((o) => clean(row[o])))) return otherwise;
    taken.set(r, [...others, i]);
    return r;
  };
  return headers.map((h, i): Role => {
    if (i === match) return "match";
    if (!clean(h) || !cells[i].length) return "skip";
    if (isSerial(cells[i]) || cells[i].every((c) => /^(polygon|polyline|point)( z)?$/i.test(c))) return "skip"; // GIS exports
    if (cells[i].filter((c) => FILE_CELL.test(c)).length >= cells[i].length * 0.8) return "file";
    // Where the unit is (Building, Floor): the map shows that.
    if (levelLabels.some((l) => keyOf(l) === keyOf(h))) return "skip";
    // By name; but where the texts clearly are another one's options, that one
    // ("Availability" of units, in a project whose floors have an Availability).
    const share = (c: { options: { value: string; label: string }[] }) =>
      cells[i].filter((t) => c.options.some((o) => loose(o.value) === loose(t) || loose(o.label) === loose(t))).length / cells[i].length;
    const all = Object.entries(project.contract?.categories ?? {});
    const byName = named(h, all);
    const fits = all.filter(([, c]) => share(c) >= 0.5).sort((a, b) => share(b[1]) - share(a[1]))[0];
    const category = byName && (!fits || share(byName[1]) >= 0.5) ? byName : fits;
    if (category) return shared(`category:${category[0]}`, i, "skip");
    const value = named(h, Object.entries(project.contract?.values ?? {}));
    if (value && cells[i].filter(isNumber).length >= cells[i].length * 0.5) return shared(`value:${value[0]}`, i, "row");
    if (hits[i] === best) return "skip"; // another name for the unit
    if (cardRows.has(keyOf(h))) return "row";
    const different = new Set(cells[i].map((c) => c.toLowerCase())).size;
    if (cells[i].every(isNumber) && different > 8) return "new-range";
    if (different > 1 && different <= 12 && different <= cells[i].length / 2) return "new-filter";
    return "row";
  });
}

export interface SheetPlan {
  /** The project with the sheet's data in. */
  project: Project;
  /** Units the sheet has a row for, and how many of those it changes. */
  matched: string[];
  changed: number;
  /** The match column's text on rows that fit no unit / more than one. */
  unmatched: string[];
  ambiguous: string[];
  /** Units with data the sheet has no row for (left as they are). */
  without: number;
  /** Filters and ranges it creates, and options it adds to ones there were. */
  created: { label: string; options?: string[] }[];
  added: { label: string; options: string[] }[];
  /** What linked units take from the client's API, so not from the sheet. */
  fromApi: { units: number; labels: string[] };
  /** "Row 12: Price “ask us” isn't a number". Those cells are skipped. */
  problems: string[];
  /** File name (lower case) → the units naming it, and the column's header. */
  files: Map<string, { units: string[]; header: string }>;
}

type Definitions = Required<Pick<ContractPart, "categories" | "values">>;

/** Whether text and media may go on an outline. One that only leads somewhere
 *  (a façade unit → its floor) stays without a card, or a click would stop there. */
const takesCard = (s: Shape) => !s.link || !!(s.info || s.description || s.image || s.media);

export function planSheet(project: Project, headers: string[], rows: string[][], roles: Role[]): SheetPlan {
  const units = unitsOf(project);
  const find = unitFinder(units);
  const matchAt = roles.indexOf("match");
  const plan: SheetPlan = { project, matched: [], changed: 0, unmatched: [], ambiguous: [], without: 0, created: [], added: [], fromApi: { units: 0, labels: [] }, problems: [], files: new Map() };
  if (matchAt < 0) return plan;

  // Rows by unit; a unit's second row is a problem, not an overwrite.
  const rowOf = new Map<string, { row: string[]; n: number }>();
  rows.forEach((row, i) => {
    const text = clean(row[matchAt]);
    if (!text) return void (row.some((c) => clean(c)) && plan.problems.push(`Row ${i + 2}: no ${headers[matchAt]}`));
    const id = find(text);
    if (id === "ambiguous") plan.ambiguous.push(text);
    else if (!id) plan.unmatched.push(text);
    else if (rowOf.has(id)) plan.problems.push(`Row ${i + 2}: ${text} is already on row ${rowOf.get(id)!.n}, skipped`);
    else rowOf.set(id, { row, n: i + 2 });
  });
  plan.matched = [...rowOf.keys()];
  plan.without = units.filter((u) => u.data && !rowOf.has(u.id)).length;

  // Definitions: what the project has, plus what the sheet adds.
  const defs: Definitions = { categories: { ...project.contract?.categories }, values: { ...project.contract?.values } };
  const free = (label: string) => {
    const base = slug(label);
    let id = base;
    for (let n = 2; defs.categories[id] || defs.values[id]; n++) id = `${base}-${n}`;
    return id;
  };
  /** `at`: the columns it is read from; the first filled one counts. */
  const live = project.contract?.dataSource?.units?.fields ?? {};
  const allLinked = project.contract?.dataSource?.units?.link === "id";
  const linked = new Set(units.filter((u) => u.refs.length || (allLinked && u.data)).map((u) => u.id));
  const isLive = (unit: string, id: string) => id in live && linked.has(unit);
  const columns: { at: number[]; kind: "category" | "value"; id: string; isNew: boolean }[] = [];
  /** `<category> <text>` → the option made for it. */
  const words = new Map<string, string>();
  const optionFor = (id: string, text: string) => words.get(`${id} ${loose(text)}`) ?? defs.categories[id].options.find((o) => loose(o.value) === loose(text) || loose(o.label) === loose(text))?.value ?? text;
  const from = (at: number, kind: "category" | "value", id: string, isNew: boolean) => {
    const c = columns.find((x) => x.kind === kind && x.id === id);
    if (c) c.at.push(at);
    else columns.push({ at: [at], kind, id, isNew });
  };
  const cell = (row: string[], at: number[]) => at.map((i) => clean(row[i])).find(Boolean) ?? "";
  roles.forEach((role, at) => {
    const known = /^(?:category|value):(.*)$/.exec(role)?.[1];
    const texts = [...rowOf].filter(([unit]) => !known || !isLive(unit, known)).map(([, { row }]) => clean(row[at])).filter(Boolean);
    const label = labelOf(headers[at]);
    if (role === "new-range") {
      const unit = /\(([^)]+)\)\s*$/.exec(label)?.[1];
      const id = free(label.replace(/\s*\([^)]*\)\s*$/, ""));
      const prefix = texts.map((t) => /^(\p{Sc}|[A-Z]{3}(?=\s))/u.exec(t)?.[1]).find(Boolean);
      defs.values[id] = { label: label.replace(/\s*\([^)]*\)\s*$/, "") || label, ...(unit && { unit }), ...(prefix && { prefix }) };
      from(at, "value", id, true);
      plan.created.push({ label: defs.values[id].label });
    } else if (role.startsWith("value:")) from(at, "value", role.slice(6), false);
    else if (role === "new-filter" || role.startsWith("category:")) {
      const isNew = role === "new-filter";
      const id = isNew ? free(label) : role.slice(9);
      const was = defs.categories[id] ?? { label, options: [] };
      const has = (t: string) => was.options.some((o) => loose(o.value) === loose(t) || loose(o.label) === loose(t));
      // 0 and 1 all the way down the column mean No and Yes.
      const all = new Set(rows.map((r) => clean(r[at]).toLowerCase()).filter(Boolean));
      const yesNo = isNew && all.size === 2 && [...all].every((t) => t in YES_NO) && new Set([...all].map((t) => YES_NO[t])).size === 2;
      const extra = [...new Map(texts.filter((t) => !has(t)).map((t) => [loose(t), t])).values()];
      if (extra.length > MAX_OPTIONS) {
        plan.problems.push(`${label}: ${extra.length} different texts are too many for a filter, column skipped`);
        return;
      }
      if (isNew) extra.sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
      const used = new Set(was.options.map((o) => o.value));
      const coloured = was.options.some((o) => o.color);
      const options = extra.map((text, i) => {
        const shown = yesNo ? YES_NO[text.toLowerCase()] : text;
        let value = slug(shown);
        for (let n = 2; used.has(value); n++) value = `${slug(shown)}-${n}`;
        used.add(value);
        words.set(`${id} ${loose(text)}`, value);
        return { value, label: shown, ...(coloured && { color: PALETTE[i % PALETTE.length] }) };
      });
      defs.categories[id] = { ...was, options: [...was.options, ...options] };
      from(at, "category", id, isNew);
      if (isNew) plan.created.push({ label, options: options.map((o) => o.label) });
      else if (extra.length) plan.added.push({ label: was.label, options: extra });
    } else if (role === "file")
      for (const [unit, { row }] of rowOf) {
        const name = clean(row[at]).split(/[\\/]/).at(-1)!.toLowerCase();
        if (!name) continue;
        const f = plan.files.get(name) ?? { units: [], header: label };
        if (!f.units.includes(unit)) f.units.push(unit);
        plan.files.set(name, f);
      }
  });

  // The cells, read exactly as an API's answer would be.
  const asApi: ContractProject = {
    name: "", rootScene: "s", categories: defs.categories, values: defs.values,
    scenes: [{ id: "s", title: "", image: "", hotspots: plan.matched.map((id) => ({ id, unitRef: id, points: [] })) }],
  };
  const items = [...rowOf].map(([id, { row }]) => ({ id, ...Object.fromEntries(columns.map((c, i) => [`c${i}`, c.kind === "value" ? numberText(cell(row, c.at)) : optionFor(c.id, cell(row, c.at))])) }));
  const { units: read } = readUnits(asApi, { matchBy: "id", fields: Object.fromEntries(columns.map((c, i) => [c.id, { from: `c${i}` }])) }, items);
  // The API is the source of truth for what it fills.
  const kept = new Set<string>();
  for (const u of read)
    for (const c of columns) {
      const row = rowOf.get(u.id)!.row;
      if (!isLive(u.id, c.id) || !cell(row, c.at)) continue;
      delete u.categories[c.id];
      delete u.values[c.id];
      kept.add(u.id);
      const label = (defs.categories[c.id] ?? defs.values[c.id]).label;
      if (!plan.fromApi.labels.includes(label)) plan.fromApi.labels.push(label);
    }
  plan.fromApi.units = kept.size;
  const byId = new Map(read.map((u) => [u.id, u]));
  for (const c of columns)
    if (c.kind === "value")
      for (const [id, { row, n }] of rowOf) {
        const text = cell(row, c.at);
        if (text && !isLive(id, c.id) && byId.get(id)?.values[c.id] === undefined) plan.problems.push(`Row ${n}: ${headers[c.at.find((i) => clean(row[i]))!]} “${text}” isn't a number`);
      }
  for (const c of columns)
    if (c.at.length > 1)
      for (const [id, { row, n }] of rowOf) {
        if (isLive(id, c.id)) continue;
        const texts = c.at.map((i) => clean(row[i])).filter(Boolean);
        if (new Set(texts.map((t) => t.toLowerCase())).size > 1) plan.problems.push(`Row ${n}: ${c.at.map((i) => headers[i]).join(" and ")} differ, “${texts[0]}” used`);
      }

  const rowColumns = roles.flatMap((r, at) => (r === "row" ? [at] : []));
  const touched = new Set<string>();
  const scenes = project.scenes.map((scene): Scene => {
    const here = new Set<string>();
    const shapes = scene.shapes.map((s): Shape => {
      const u = s.kind === "polygon" ? byId.get(s.id) : undefined;
      const row = u && rowOf.get(s.id)?.row;
      if (!u || !row) return s;
      const categories = { ...s.data?.categories };
      let category = s.category;
      for (const [id, v] of Object.entries(u.categories)) {
        here.add(id);
        // The scene's colour category lives in the shape's own category.
        if (id === scene.colorBy) category = `${id}:${v}`;
        else categories[id] = v;
      }
      const values = { ...s.data?.values, ...u.values };
      Object.keys(u.values).forEach((id) => here.add(id));
      const info = { ...s.info };
      if (takesCard(s)) for (const at of rowColumns) {
        // A line the card has keeps its own wording of the name.
        const label = Object.keys(info).find((k) => keyOf(k) === keyOf(headers[at])) ?? labelOf(headers[at]);
        if (clean(row[at])) info[label] = clean(row[at]);
      }
      const next: Shape = {
        ...s,
        category,
        data: { ...s.data, categories: Object.keys(categories).length ? categories : undefined, values: Object.keys(values).length ? values : undefined },
        info: Object.keys(info).length ? info : s.info,
      };
      if (same(next, s)) return s;
      touched.add(s.id);
      return next;
    });
    if (!here.size) return scene;
    // New filters show where their units are; a scene without any gets them all.
    const wanted = (kind: "category" | "value") => columns.filter((c) => c.kind === kind && here.has(c.id) && (c.isNew || !scene.filters)).map((c) => c.id);
    const join = (a: string[] | undefined, b: string[]) => (b.length ? [...new Set([...(a ?? []), ...b])] : a);
    const [cats, vals] = [wanted("category"), wanted("value")];
    const filters = cats.length || vals.length ? { ...scene.filters, ...(cats.length && { categories: join(scene.filters?.categories, cats) }), ...(vals.length && { ranges: join(scene.filters?.ranges, vals) }) } : scene.filters;
    return { ...scene, shapes, filters };
  });
  plan.changed = touched.size;

  // Options of a colour category are the editor's own categories too.
  const colourBy = new Set(project.scenes.map((s) => s.colorBy));
  const colours: Category[] = Object.entries(defs.categories).flatMap(([id, c]) =>
    colourBy.has(id) ? c.options.filter((o) => !project.categories.some((x) => x.id === `${id}:${o.value}`)).map((o) => ({ id: `${id}:${o.value}`, label: o.label, color: o.color ?? "#94a3b8" })) : [],
  );
  const contract = { ...project.contract };
  if (Object.keys(defs.categories).length) contract.categories = defs.categories;
  if (Object.keys(defs.values).length) contract.values = defs.values;
  plan.project = { ...project, scenes, contract, categories: colours.length ? [...project.categories, ...colours] : project.categories };
  return plan;
}
