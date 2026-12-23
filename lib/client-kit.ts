/**
 * The client kit: the standard spreadsheet for each template, and the checks
 * that say whether a client's sheet, files or API follow the standard
 * (client-kit/*.md). Pure: scripts/client-kit.mts and kit-check.mts read and write.
 */
import { checkUnitsResponse, UnitId, UNIT_STATUSES } from "@/contract/units-api.ts";
import { applySheet, sheetColumns, UNIT_ID } from "./draft-import";
import { emptyDraft } from "./draft";
import { BUILTIN_ICONS } from "@/contract/icons.ts";
import { isGroup } from "./amenities";
import { AMENITIES, COLOUR_HEADERS, LANDMARK_HEADERS, STYLES, TRAVEL } from "./landmark-sheet";
import type { Project } from "./types";
import type { ContractTemplate } from "./templates/manifest";
import type { WriteSheet } from "./xlsx-write";

/** What a file is: the word after the unit ID or type in its name. */
export const FILE_KINDS = {
  plan: { ext: ["jpg", "jpeg", "png", "webp", "pdf"], many: false, what: "Floor plan of the unit" },
  photo: { ext: ["jpg", "jpeg", "png", "webp"], many: true, what: "Photo or render" },
  tour: { ext: ["jpg", "jpeg", "webp"], many: true, what: "360° photo (equirectangular, 2:1)" },
  cutsheet: { ext: ["pdf"], many: false, what: "Detail sheet" },
  video: { ext: ["mp4"], many: false, what: "Film" },
  model: { ext: ["glb"], many: false, what: "3D model" },
} as const;
type Kind = keyof typeof FILE_KINDS;

/** The levels units are on: those with a status. */
export const unitLevels = (t: ContractTemplate) => t.levels.filter((l) => (t.fields[l.type] ?? []).some((f) => f.id === "status"));

type ColourRow = (string | number | undefined)[];
const LISTS = [Object.values(TRAVEL), Object.values(STYLES), Object.values(BUILTIN_ICONS).map((i) => i.label)];
/** The Landmarks and Colours sheets, with their dropdowns' texts on a third. */
function landmarkPages(colours: ColourRow[]): WriteSheet[] {
  const from = (column: number) => ({ sheet: "Lists", column, first: 2, last: 1 + LISTS[column].length });
  return [
    { name: "Landmarks", rows: [LANDMARK_HEADERS], choices: [{ column: LANDMARK_HEADERS.indexOf("Travel"), from: from(0) }] },
    { name: "Colours", rows: [COLOUR_HEADERS, ...colours], choices: [{ column: COLOUR_HEADERS.indexOf("Style"), from: from(1) }] },
    { name: "Lists", rows: [["Travel", "Styles", "Built-in icons"], ...Array.from({ length: Math.max(...LISTS.map((l) => l.length)) }, (_, i) => LISTS.map((l) => l[i]))] },
  ];
}

/** The blank Landmarks and Colours sheets for a project: its own filters, colours and groups filled in. */
export const landmarkSheets = (p: Project): WriteSheet[] =>
  landmarkPages([
    ...Object.entries(p.contract?.categories ?? {}).flatMap(([id, c]) => c.options.map((o): ColourRow => [c.label, o.label, p.categories.find((x) => x.id === `${id}:${o.value}`)?.color ?? o.color])),
    ...p.categories.filter(isGroup).map((g): ColourRow => [AMENITIES, g.label, g.color, undefined, g.pinStyle && STYLES[g.pinStyle], g.pinSize]),
  ]);

/** The standard workbook: the units to fill in, the allowed texts, how to. */
export function workbook(t: ContractTemplate): WriteSheet[] {
  const cols = sheetColumns(t);
  const lists = cols.filter((c) => c.field?.options?.length);
  const longest = Math.max(1, ...lists.map((c) => c.field!.options!.length));
  const options: WriteSheet = { name: "Options", rows: [lists.map((c) => c.header), ...Array.from({ length: longest }, (_, i) => lists.map((c) => c.field!.options![i]?.label))] };
  const about = (c: (typeof cols)[number]) => {
    const f = c.field;
    if (!f) return `The ${c.header.toLowerCase()}'s name${t.levels.find((l) => l.type === c.level)?.optional ? ". Leave empty if there is none" : ""}`;
    if (f.kind === "category") return "One of the texts on the Options sheet";
    return `A number${f.unit ? ` in ${f.unit}` : f.prefix ? ` in ${f.prefix}` : ""}, without the unit`;
  };
  return [
    {
      name: "Units",
      rows: [[UNIT_ID, ...cols.map((c) => c.header)]],
      choices: lists.map((c, i) => ({ column: cols.indexOf(c) + 1, from: { sheet: "Options", column: i, first: 2, last: 1 + c.field!.options!.length } })),
    },
    options,
    ...landmarkPages(lists.filter((c) => c.field!.options!.some((o) => o.color)).flatMap((c) => c.field!.options!.map((o): ColourRow => [c.field!.label, o.label, o.color]))),
    {
      name: "How to fill it in",
      rows: [
        ["Column", "What goes in it", "Needed"],
        [UNIT_ID, "The unit's ID, the same in your API and file names: letters, digits, - _ and . only. Never reuse one", "Yes"],
        ...cols.map((c) => [c.header, about(c), c.field ? (c.field.required ? "Yes" : "") : t.levels.find((l) => l.type === c.level)?.optional ? "" : "Yes"]),
        ["Your own columns", "Add any others (View, Furnishing…): they can become filters or lines on the card", ""],
        ["Landmarks sheet", "Optional. A row per place nearby: its group (Shopping, Schools…), where it is on the picture in % from the left and top, and the way there: From (a place on the picture), Travel, Distance, Time. Repeat the landmark for another way", ""],
        ["Colours sheet", `Optional. The colour of each filter option, as #2563eb or a name. For a group of pins write ${AMENITIES} under Filter; it can also have an icon, a style and a size`, ""],
      ],
    },
  ];
}

export interface Finding {
  level: "error" | "warning";
  text: string;
}
const error = (text: string): Finding => ({ level: "error", text });
const warning = (text: string): Finding => ({ level: "warning", text });
const some = (list: string[]) => list.slice(0, 5).join(", ") + (list.length > 5 ? ` and ${list.length - 5} more` : "");

/** A filled-in sheet against its template, and the unit IDs in it. */
export function checkSheet(t: ContractTemplate, headers: string[], rows: string[][]): { ids: string[]; findings: Finding[] } {
  const out: Finding[] = [];
  const filled = rows.map((row, i) => ({ row, n: i + 2 })).filter(({ row }) => row.some((c) => c?.trim()));
  const cell = (row: string[], header: string) => row[headers.findIndex((h) => h.trim().toLowerCase() === header.toLowerCase())]?.trim() ?? "";
  if (!filled.length) return { ids: [], findings: [error("The sheet has no rows")] };
  const seen = new Map<string, number>();
  if (!headers.some((h) => h.trim().toLowerCase() === UNIT_ID.toLowerCase())) out.push(error(`No “${UNIT_ID}” column`));
  else
    for (const { row, n } of filled) {
      const id = cell(row, UNIT_ID);
      if (!id) out.push(error(`Row ${n}: no ${UNIT_ID}`));
      else if (!UnitId.safeParse(id).success) out.push(error(`Row ${n}: ${UNIT_ID} “${id}”: letters, digits, - _ and . only`));
      else if (seen.has(id)) out.push(error(`Row ${n}: ${UNIT_ID} “${id}” is already on row ${seen.get(id)}`));
      else seen.set(id, n);
    }
  const cols = sheetColumns(t);
  const levels = unitLevels(t).map((l) => l.type);
  const has = (h: string) => headers.some((x) => x.trim().toLowerCase() === h.toLowerCase());
  // Needed only on rows of its own level (a villa's typology, not an apartment's).
  for (const c of cols.filter((x) => x.field?.required && levels.includes(x.level))) {
    const name = cols.find((x) => !x.field && x.level === c.level)!.header;
    const own = filled.filter(({ row }) => cell(row, name));
    if (!own.length) continue;
    if (!has(c.header)) out.push(error(`No “${c.header}” column`));
    else {
      const empty = own.filter(({ row }) => !cell(row, c.header));
      if (empty.length) out.push(error(`${c.header} is empty on ${empty.length} row${empty.length > 1 ? "s" : ""} (${some(empty.map((e) => String(e.n)))})`));
    }
  }
  const result = applySheet(t, emptyDraft(t, "check"), headers, rows);
  out.push(...result.problems.filter((p) => !p.includes(UNIT_ID)).map(error));
  if (result.ignored.length) out.push(warning(`Your own columns, not in the standard: ${some(result.ignored)}. They can still be used, as filters or card text`));
  return { ids: [...seen.keys()], findings: out };
}

/** File names against the rule `<unit ID or type>-<kind>[-<number or room>].<ext>`. */
export function checkFiles(paths: string[], ids: string[], types: string[]): Finding[] {
  const out: Finding[] = [];
  const known = new Map([...types.map((x) => [x.toLowerCase(), "type"] as const), ...ids.map((x) => [x.toLowerCase(), "unit"] as const)]);
  const files = paths.filter((p) => !p.split("/").some((x) => x.startsWith(".") || x === "__MACOSX") && !/^project\//i.test(p));
  const taken = new Map<string, string>();
  const covered = new Set<string>();
  let good = 0;
  for (const path of files) {
    const name = path.split("/").at(-1)!;
    const m = /^(.+)-(plan|photo|tour|cutsheet|video|model)(?:-([a-z0-9-]+))?\.([a-z0-9]+)$/i.exec(name);
    if (!m) {
      out.push(error(`${path}: not named <unit ID or type>-<${Object.keys(FILE_KINDS).join("|")}>, e.g. ${ids[0] ?? "A-101"}-plan.jpg`));
      continue;
    }
    const [, owner, word, part, ext] = m;
    const kind = FILE_KINDS[word.toLowerCase() as Kind];
    const whose = known.get(owner.toLowerCase());
    if (!whose) out.push(error(`${path}: “${owner}” is not a unit ID or type`));
    else if (!(kind.ext as readonly string[]).includes(ext.toLowerCase())) out.push(error(`${path}: a ${word.toLowerCase()} is ${kind.ext.join(", ")}`));
    else if (kind.many && !part) out.push(error(`${path}: add a number or room, e.g. ${owner}-${word}-1.${ext}`));
    else {
      const key = `${owner}-${word}-${part ?? ""}`.toLowerCase();
      if (taken.has(key)) out.push(error(`${path}: the same file as ${taken.get(key)}`));
      else {
        taken.set(key, path);
        good++;
        if (word.toLowerCase() === "plan") covered.add(owner.toLowerCase());
      }
    }
  }
  if (!files.length) out.push(error("The folder has no files"));
  else if (!good) out.push(error("No file follows the naming rule"));
  else if (!covered.size) out.push(warning("No plans: visitors will see units without a floor plan"));
  return out;
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** A live API against the standard: every page, the token and the errors. */
export async function checkApi(url: string, token: string, call: Fetch = fetch): Promise<{ ids: string[]; findings: Finding[] }> {
  const out: Finding[] = [];
  const get = async (change: Record<string, string>, auth: string | undefined = token) => {
    const to = new URL(url);
    for (const [k, v] of Object.entries(change)) to.searchParams.set(k, v);
    return call(to.href, { headers: { Accept: "application/json", ...(auth && { Authorization: `Bearer ${auth}` }) }, redirect: "error", signal: AbortSignal.timeout(15_000) });
  };
  const target = new URL(url);
  if (target.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(target.hostname)) out.push(error("The address must be https"));
  const ids: string[] = [];
  const size = 200;
  let total: number | undefined;
  for (let page = 1; page <= 200; page++) {
    const res = await get({ page: String(page), pageSize: String(size) });
    if (!res.ok) return { ids, findings: [...out, error(`Page ${page} answered ${res.status}`)] };
    const json: unknown = await res.json().catch(() => undefined);
    const wrong = checkUnitsResponse(json);
    out.push(...wrong.map((w) => error(`Page ${page}: ${w}`)));
    const units = json && typeof json === "object" && "units" in json && Array.isArray(json.units) ? (json.units as { id?: unknown }[]) : undefined;
    if (!units) return { ids, findings: out };
    const { total: said, page: at } = json as { total?: number; page?: number };
    if (at !== page) out.push(error(`Asked for page ${page}, the answer says page ${at}`));
    if (total !== undefined && said !== total) out.push(warning(`total changed from ${total} to ${said} between pages`));
    total = said;
    if (page > 1 && units.length && ids.includes(String(units[0].id))) return { ids, findings: [...out, error(`Page ${page} repeats units: paging doesn't work`)] };
    ids.push(...units.map((u) => String(u.id)));
    if (units.length < size) break;
  }
  const twice = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (twice.length) out.push(error(`Unit IDs sent more than once: ${some(twice)}`));
  if (total !== ids.length) out.push(error(`total is ${total}, but ${ids.length} units came`));
  if (!ids.length) out.push(warning("The project has no units"));
  const [none, bad] = await Promise.all([get({}, ""), get({ page: "0" })]);
  if (none.status !== 401) out.push(error(`Without a token it answered ${none.status}, not 401`));
  if (bad.status !== 400) out.push(warning(`page=0 answered ${bad.status}, not 400`));
  return { ids, findings: out };
}

/** The sheet's units and the API's: they must be the same ones. */
export function compareIds(sheet: string[], api: string[]): Finding[] {
  const [a, b] = [new Set(sheet), new Set(api)];
  const onlySheet = sheet.filter((x) => !b.has(x)), onlyApi = api.filter((x) => !a.has(x));
  return [
    ...(onlySheet.length ? [warning(`In the sheet but not the API: ${some(onlySheet)}`)] : []),
    ...(onlyApi.length ? [warning(`In the API but not the sheet: ${some(onlyApi)}`)] : []),
  ];
}

export { UNIT_STATUSES };
