/**
 * Connecting a client's units API (`dataSource.units`), worked out from an
 * answer it gave: where the list is, how it pages, which field names the unit
 * and which fills each filter and number. First guesses only: the person
 * confirms them (components/organisms/editor/connect-api-dialog.tsx). Every
 * API is different, so nothing here knows a client. Pure.
 */
import type { ContractDataField, ContractProject, ContractUnitsSource } from "../contract/schema.ts";
import { at, readUnits } from "../contract/units.ts";
import { validateProject } from "../contract/validate.ts";
import { toContract } from "./contract-adapter.ts";
import type { Project, Shape } from "./types.ts";

export type Paging = NonNullable<ContractUnitsSource["paging"]>;
/** `label`: by the name on the map; connecting then writes it as each unit's `unitRef`. */
export type LinkBy = "unitRef" | "id" | "label";
type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const keyOf = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const textOf = (v: unknown) => (typeof v === "string" ? v.trim() : typeof v === "number" || typeof v === "boolean" ? String(v) : "");
/** A key with a dot (or none) can't be written as a path. */
const usable = (k: string) => k.trim() !== "" && !k.includes(".") && !/^\s/.test(k);

/** What is wrong with an address, by the contract's own rules (https, no login or secret in it). */
export function urlProblem(url: string): string | undefined {
  const p: ContractProject = { name: "x", rootScene: "x", scenes: [], dataSource: { units: { url, matchBy: "id", fields: {} } } };
  return validateProject(p).find((i) => i.severity === "error" && i.path === "dataSource.units.url")?.message;
}

/** The server variable holding the token for an address. One per host, so a
 *  token is never sent to another client's API. */
export const tokenVariable = (url: string) => `UNITS_API_TOKEN_${new URL(url).hostname.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}`;

/** Lists of objects in the answer, longest first; "" = the answer itself. */
export function findLists(json: unknown): { path: string; size: number }[] {
  const out: { path: string; size: number }[] = [];
  const walk = (node: unknown, path: string, depth: number) => {
    if (Array.isArray(node)) {
      if (node.some(isObject)) out.push({ path, size: node.length });
    } else if (isObject(node) && depth < 4) for (const [k, v] of Object.entries(node)) if (usable(k)) walk(v, path ? `${path}.${k}` : k, depth + 1);
  };
  walk(json, "", 0);
  return out.sort((a, b) => b.size - a.size);
}

export interface ApiField {
  path: string;
  /** Different values, the first few hundred. */
  values: string[];
  /** Items that have it, and whether all of those are numbers. */
  filled: number;
  numeric: boolean;
}

const MAX_VALUES = 400;

/** The items' fields as paths ("price", "areas.total"), in the order sent. */
export function apiFields(items: unknown[]): ApiField[] {
  const found = new Map<string, { values: Set<string>; filled: number; numeric: boolean }>();
  const walk = (node: Json, prefix: string, depth: number) => {
    for (const [k, v] of Object.entries(node)) {
      if (!usable(k)) continue;
      const path = prefix + k;
      if (isObject(v) && depth < 4) {
        walk(v, `${path}.`, depth + 1);
        continue;
      }
      const f = found.get(path) ?? found.set(path, { values: new Set(), filled: 0, numeric: true }).get(path)!;
      const text = textOf(v);
      if (!text) continue;
      f.filled++;
      f.numeric &&= /^-?[\d,]+(\.\d+)?$/.test(text);
      if (f.values.size < MAX_VALUES) f.values.add(text);
    }
  };
  for (const item of items) if (isObject(item)) walk(item, "", 0);
  return [...found].map(([path, f]) => ({ path, values: [...f.values], filled: f.filled, numeric: f.numeric && f.filled > 0 }));
}

/** The answer's single values around the list (page, total, next…), by path. */
function envelope(json: unknown): [string, unknown][] {
  const out: [string, unknown][] = [];
  const walk = (node: unknown, prefix: string, depth: number) => {
    if (isObject(node) && depth < 3)
      for (const [k, v] of Object.entries(node)) {
        if (!usable(k)) continue;
        if (isObject(v)) walk(v, `${prefix}${k}.`, depth + 1);
        else if (!Array.isArray(v)) out.push([prefix + k, v]);
      }
  };
  walk(json, "", 0);
  return out;
}

const PAGE = ["page", "currentpage", "pagenumber", "pageindex", "pageno"];
const SIZE = ["pagesize", "perpage", "limit", "size", "itemsperpage", "take", "pagelimit"];
const OFFSET = ["offset", "skip"];
const NEXT = ["next", "nexturl", "nextpage", "nextlink", "nextpageurl"];
const TOTAL = ["total", "totalcount", "totalitems", "totalunits", "totalresults", "totalrecords", "count"];

/** How the list is split, from the answer and the address; and how many units it says there are. */
export function guessPaging(json: unknown, url: string | undefined, sent: number): { paging?: Paging; total?: number } {
  const around = envelope(json);
  const last = (path: string) => path.split(".").at(-1)!;
  const find = (names: string[], test: (v: unknown) => boolean) => names.flatMap((n) => around.filter(([p, v]) => keyOf(last(p)) === n && test(v)))[0];
  const whole = (v: unknown) => Number.isInteger(v);
  const total = find(TOTAL, whole)?.[1] as number | undefined;
  const asked = url && URL.canParse(url) ? [...new URL(url).searchParams.keys()] : [];
  const named = (names: string[]) => asked.find((k) => names.includes(keyOf(k)));

  const next = find(NEXT, (v) => typeof v === "string" && /^(https?:|\/|\?)/.test(v));
  if (next) return { paging: { type: "next", path: next[0] }, total };

  const size = find(SIZE, (v) => whole(v) && (v as number) > 0);
  const sizing = size ? { sizeParam: named(SIZE) ?? last(size[0]), size: size[1] as number } : {};
  const page = find(PAGE, whole);
  if (page) return { paging: { type: "page", param: named(PAGE) ?? last(page[0]), ...(page[1] === 0 && { start: 0 }), ...sizing }, total };
  const offset = find(OFFSET, whole);
  if (offset) return { paging: { type: "offset", param: named(OFFSET) ?? last(offset[0]), ...sizing }, total };
  return { total: total !== undefined && total >= sent ? total : undefined };
}

/** The outlines that are units: they have a filter's option or a number. */
export function unitShapes(project: Project): Shape[] {
  const data = new Set([...Object.keys(project.contract?.categories ?? {}), ...Object.keys(project.contract?.values ?? {})]);
  return project.scenes.flatMap((s) =>
    s.shapes.filter((h) => h.kind === "polygon" && (h.data?.unitRef || [...Object.keys(h.data?.categories ?? {}), ...Object.keys(h.data?.values ?? {})].some((k) => data.has(k)) || data.has(h.category?.split(":")[0] ?? ""))),
  );
}

export interface MatchChoice {
  path: string;
  link: LinkBy;
  /** Units of the map this finds in the API, and how many the map has. */
  matched: number;
  of: number;
}

/** Each way the API's units could be the map's, best first. */
export function matchChoices(project: Project, items: unknown[], fields = apiFields(items)): MatchChoice[] {
  const units = unitShapes(project);
  const names: Record<LinkBy, Set<string>> = {
    unitRef: new Set(units.flatMap((u) => u.data?.unitRef ?? [])),
    id: new Set(units.map((u) => u.data?.unitRef ?? u.id)),
    label: new Set(units.map((u) => u.label.trim()).filter(Boolean)),
  };
  const out: MatchChoice[] = [];
  for (const f of fields) {
    const sent = items.map((i) => textOf(at(i, f.path))).filter(Boolean);
    const unique = new Set(sent);
    // A type or a building is on many units: it doesn't name one.
    if (!unique.size || unique.size < sent.length * 0.9) continue;
    for (const link of ["unitRef", "id", "label"] as const) {
      const matched = [...names[link]].filter((n) => unique.has(n)).length;
      if (matched) out.push({ path: f.path, link, matched, of: names[link].size });
    }
  }
  // As many units as possible; then what the project already says, then the shorter path.
  const rank = { unitRef: 0, id: 1, label: 2 };
  return out.sort((a, b) => b.matched - a.matched || rank[a.link] - rank[b.link] || a.path.length - b.path.length);
}

const WORDS: Record<string, string[]> = {
  price: ["price", "sellingprice", "listprice", "totalprice", "pricing", "amount", "cost"],
  status: ["status", "availability", "state", "unitstatus"],
  area: ["area", "totalarea", "total", "size", "builtuparea", "bua", "sellablearea"],
  bedrooms: ["bedrooms", "beds", "bedroomcount", "noofbedrooms"],
  type: ["type", "unittype", "layout"],
};

/** The API field that looks like each filter and number of the project, by
 *  what filters hold and by name. Each API field is used once. */
export function suggestFields(p: ContractProject, fields: ApiField[]): Record<string, ContractDataField> {
  const scores: { id: string; path: string; score: number }[] = [];
  const score = (id: string, label: string, f: ApiField) => {
    const own = [keyOf(id), keyOf(label)];
    const words = [...own, ...(WORDS[id] ?? WORDS[own[1]] ?? [])];
    const [name, whole] = [keyOf(f.path.split(".").at(-1)!), keyOf(f.path)];
    return own.includes(name) || own.includes(whole) ? 3 : words.includes(name) || words.includes(whole) ? 2 : words.some((w) => w.length > 3 && whole.includes(w)) ? 1 : 0;
  };
  for (const [id, c] of Object.entries(p.categories ?? {}))
    for (const f of fields) {
      if (!f.filled || f.values.length > Math.max(30, c.options.length * 3)) continue;
      const known = f.values.filter((v) => optionFor(c.options, v) ?? closeOption(c.options, v)).length / f.values.length;
      const total = score(id, c.label, f) + known * 4;
      if (total >= 2) scores.push({ id, path: f.path, score: total });
    }
  for (const [id, v] of Object.entries(p.values ?? {}))
    for (const f of fields) {
      const total = f.numeric ? score(id, v.label, f) : 0;
      if (total) scores.push({ id, path: f.path, score: total });
    }
  const out: Record<string, ContractDataField> = {};
  const used = new Set<string>();
  for (const s of scores.sort((a, b) => b.score - a.score)) {
    if (out[s.id] || used.has(s.path)) continue;
    used.add(s.path);
    out[s.id] = { from: s.path };
  }
  return out;
}

type Options = { value: string; label: string }[];
/** The option a value is without being told: the same rule as the site's (contract/units.ts). */
export const optionFor = (options: Options, text: string) => options.find((o) => [o.value, o.label].some((x) => x.toLowerCase() === text.toLowerCase()));

/** A close option for a value that is none of them: "Type_3" → "Type 3". */
export const closeOption = (options: Options, text: string) => options.find((o) => [o.value, o.label].some((x) => keyOf(x) === keyOf(text)));

/** `field` with the close options of its values written into its map. */
export function withMap(p: ContractProject, category: string, field: ContractDataField, fields: ApiField[]): ContractDataField {
  const options = p.categories?.[category]?.options;
  if (!options) return field;
  const map: Record<string, string> = {};
  for (const v of fields.find((f) => f.path === field.from)?.values ?? []) {
    const close = optionFor(options, v) ? undefined : closeOption(options, v);
    if (close) map[v] = close.value;
  }
  return Object.keys(map).length ? { ...field, map: { ...map, ...field.map } } : field;
}

/** The project connected: the settings, and with `label` each unit's
 *  reference. Names that two different units share are left out. */
export function connect(project: Project, source: ContractUnitsSource, link: LinkBy, items: unknown[]): Project {
  const settings: ContractUnitsSource = { ...source };
  delete settings.link;
  if (link === "id") settings.link = "id";
  const next: Project = { ...project, contract: { ...project.contract, dataSource: { units: settings } } };
  if (link !== "label") return next;
  const sent = new Set(items.map((i) => textOf(at(i, source.matchBy))));
  const units = new Set(unitShapes(project));
  return {
    ...next,
    scenes: project.scenes.map((s) => ({
      ...s,
      shapes: s.shapes.map((h) => (units.has(h) && sent.has(h.label.trim()) ? { ...h, data: { ...h.data, unitRef: h.label.trim() } } : h)),
    })),
  };
}

/** What the site would show with these settings: the same reading (contract/units.ts). */
export function previewUnits(connected: Project, items: unknown[]) {
  const p = toContract(connected);
  const source = p.dataSource!.units!;
  return { ...readUnits(p, source, items), problems: validateProject(p).filter((i) => i.severity === "error" && i.path.startsWith("dataSource")) };
}
