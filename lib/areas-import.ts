/**
 * Area details from a client's workbook (Areas / Columns / Options / Scenes
 * sheets, e.g. data/new-project-data.xlsx) onto the open project's outlines.
 *
 * - **Scenes**: "Rename to" gives a scene a readable URL name (links and the
 *   start scene follow), "Title" its title.
 * - **Areas**: one row per outline, found by its scene + Area ID (outlines are
 *   drawn in the editor; the sheet never adds one). Name → label, Description,
 *   Image, Opens (a scene to zoom into), Enquire URL fill the shape's own
 *   fields; every other column goes on the details card (`info`) under its
 *   label, with its unit.
 * - **Columns** says what each extra column is. A *filter* column's values are
 *   categories (colour from **Options**): the first filter column filled on a
 *   row sets the outline's category, so the viewer's legend and colours follow.
 *
 * Only filled cells change anything (merging, never wiping), so the sheet can
 * be imported again after it changes. The editor's data model has no second
 * language or button text: those columns are listed as not kept. Pure.
 */
import type { Category, Project, Shape } from "./types";

export interface RawSheet {
  name: string;
  headers: string[];
  rows: string[][];
}

export interface AreasImport {
  project: Project;
  /** Scene id → new id, for the ones renamed. */
  renamed: Record<string, string>;
  scenesRenamed: number;
  titlesChanged: number;
  areasUpdated: number;
  categoriesAdded: number;
  /** "Areas row 5: …": that cell / row is skipped. */
  problems: string[];
  /** Columns of the Areas sheet that go nowhere, with the reason. */
  notKept: string[];
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const slug = (s: string) => norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const isArabic = (h: string) => /\(ar\)\s*$/i.test(h);
/** Spreadsheet colours, as the sheet writes them. */
const COLOUR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Columns the Areas sheet has by itself; the rest are described in Columns. */
const BUILT_IN = new Set(["scene", "area id", "name", "description", "image", "opens", "button", "enquire url", "tag"]);

/** The sheet called this (any case), or undefined. */
export const sheetNamed = (sheets: RawSheet[], name: string) => sheets.find((s) => norm(s.name) === name);

/** Whether this workbook is in the Areas format (so the dialog can say when it isn't). */
export function isAreasWorkbook(sheets: RawSheet[]) {
  const a = sheetNamed(sheets, "areas");
  return !!a && ["scene", "area id"].every((h) => a.headers.some((x) => norm(x) === h));
}

/** A number as a card shows it: 2450000 → "2,450,000"; text stays as written. */
function display(raw: string, unit: string) {
  const n = Number(raw.replace(/,/g, ""));
  const text = raw.trim() !== "" && Number.isFinite(n) ? n.toLocaleString("en-US", { maximumFractionDigits: 2 }) : raw.trim();
  return unit ? `${text} ${unit}` : text;
}

export function importAreas(project: Project, sheets: RawSheet[]): AreasImport {
  const result: AreasImport = { project, renamed: {}, scenesRenamed: 0, titlesChanged: 0, areasUpdated: 0, categoriesAdded: 0, problems: [], notKept: [] };
  const areas = sheetNamed(sheets, "areas");
  if (!areas || !isAreasWorkbook(sheets)) {
    result.problems.push("No “Areas” sheet with Scene and Area ID columns: nothing to place the rows by");
    return result;
  }
  if (project.contract) {
    result.problems.push("This project is in the POC contract's format: its unit data is edited in the Inspector, not from an Areas sheet");
    return result;
  }

  const col = (sheet: RawSheet, name: string) => sheet.headers.findIndex((h) => norm(h) === name);
  const cell = (sheet: RawSheet, row: string[], name: string) => (col(sheet, name) < 0 ? "" : (row[col(sheet, name)]?.trim() ?? ""));

  // ---- Scenes: rename + title ----
  let scenes = project.scenes.map((s) => ({ ...s }));
  let start = project.startScene;
  const sheetScenes = sheetNamed(sheets, "scenes");
  sheetScenes?.rows.forEach((row, r) => {
    const at = `Scenes row ${r + 2}`;
    const from = cell(sheetScenes, row, "scene");
    const to = slug(cell(sheetScenes, row, "rename to"));
    const title = cell(sheetScenes, row, "title");
    if (!from) return;
    // Already renamed (the sheet is imported again): the new name is the scene.
    const scene = scenes.find((s) => s.id === from) ?? (to ? scenes.find((s) => s.id === to) : undefined);
    if (!scene) return void result.problems.push(`${at}: no scene “${from}”`);
    let id = scene.id;
    if (to && to !== id) {
      if (scenes.some((s) => s.id === to)) result.problems.push(`${at}: a scene called “${to}” already exists`);
      else {
        const old = id;
        scenes = scenes.map((s) => ({ ...s, id: s.id === old ? to : s.id, shapes: s.shapes.map((sh) => (sh.link === old ? { ...sh, link: to } : sh)) }));
        if (start === old) start = to;
        for (const [k, v] of Object.entries(result.renamed)) if (v === old) result.renamed[k] = to;
        result.renamed[old] = to;
        result.scenesRenamed++;
        id = to;
      }
    }
    if (title && scenes.find((s) => s.id === id)!.title !== title) {
      scenes = scenes.map((s) => (s.id === id ? { ...s, title } : s));
      result.titlesChanged++;
    }
  });
  const sceneIds = new Set(scenes.map((s) => s.id));

  // ---- Columns and Options ----
  type Def = { header: string; use: "filter" | "range" | "card"; label: string; unit: string };
  const defs: Def[] = [];
  const columns = sheetNamed(sheets, "columns");
  columns?.rows.forEach((row) => {
    const header = cell(columns, row, "column");
    const use = norm(cell(columns, row, "use"));
    if (!header || !["filter", "range", "card"].includes(use)) return;
    defs.push({ header, use: use as Def["use"], label: cell(columns, row, "label (en)") || header, unit: cell(columns, row, "unit (en)") });
  });
  const options = new Map<string, Map<string, { label: string; color?: string }>>();
  const optionSheet = sheetNamed(sheets, "options");
  optionSheet?.rows.forEach((row, r) => {
    const column = norm(cell(optionSheet, row, "column"));
    const value = cell(optionSheet, row, "value");
    if (!column || !value) return;
    const color = cell(optionSheet, row, "colour") || cell(optionSheet, row, "color");
    if (color && !COLOUR.test(color)) result.problems.push(`Options row ${r + 2}: “${color}” is not a colour like #70C50F`);
    const list = options.get(column) ?? new Map();
    list.set(norm(value), { label: cell(optionSheet, row, "label (en)") || value, color: COLOUR.test(color) ? color : undefined });
    options.set(column, list);
  });

  // The Areas sheet's columns: which go nowhere.
  const described = new Set(defs.map((d) => norm(d.header)));
  for (const h of areas.headers) {
    const n = norm(h);
    if (!n || BUILT_IN.has(n) || described.has(n)) continue;
    result.notKept.push(isArabic(h) ? `${h} (the editor holds one language)` : `${h} (not described in the Columns sheet)`);
  }
  if (col(areas, "button") >= 0) result.notKept.push("Button (the viewer uses its own button text)");

  // ---- Areas ----
  const categories: Category[] = [...project.categories];
  const addedCategories = new Set<string>();
  const patches = new Map<string, Map<string, Partial<Shape>>>();

  areas.rows.forEach((row, r) => {
    const at = `Areas row ${r + 2}`;
    const sceneId = cell(areas, row, "scene");
    const areaId = cell(areas, row, "area id");
    if (!sceneId && !areaId) return;
    // The scene by its new name, or by an old one that was renamed.
    const scene = scenes.find((s) => s.id === (sceneIds.has(sceneId) ? sceneId : (result.renamed[sceneId] ?? sceneId)));
    if (!scene) return void result.problems.push(`${at}: no scene “${sceneId}”`);
    const shape = scene.shapes.find((s) => s.id === areaId);
    if (!shape) return void result.problems.push(`${at}: no area “${areaId}” on “${scene.id}” (outline it in the editor first, with that ID)`);

    const patch: Partial<Shape> = {};
    const name = cell(areas, row, "name");
    if (name) patch.label = name;
    const description = cell(areas, row, "description");
    if (description) patch.description = description;
    const image = cell(areas, row, "image");
    if (image) patch.image = image;
    const url = cell(areas, row, "enquire url");
    if (url) patch.url = url;
    const opens = cell(areas, row, "opens");
    if (opens) {
      const target = sceneIds.has(opens) ? opens : result.renamed[opens];
      if (target && sceneIds.has(target)) patch.link = target;
      else result.problems.push(`${at}: Opens “${opens}” is not a scene`);
    }

    const info: Record<string, string> = {};
    const tag = cell(areas, row, "tag");
    if (tag) info.Tag = tag;
    let category: string | undefined;
    for (const d of defs) {
      const raw = cell(areas, row, norm(d.header));
      if (!raw) continue;
      if (d.use !== "filter") {
        info[d.label] = display(raw, d.unit);
        continue;
      }
      const option = options.get(norm(d.header))?.get(norm(raw));
      if (!option) {
        result.problems.push(`${at}: ${d.label} “${raw}” is not one of its Options`);
        info[d.label] = raw;
        continue;
      }
      info[d.label] = option.label;
      if (category) continue;
      category = `${slug(d.header)}-${slug(raw)}`;
      if (!categories.some((c) => c.id === category)) {
        categories.push({ id: category, label: option.label, color: option.color ?? "#64748b" });
        addedCategories.add(category);
      }
    }
    if (category) patch.category = category;

    const forScene = patches.get(scene.id) ?? new Map<string, Partial<Shape>>();
    const before = forScene.get(shape.id);
    if (Object.keys(info).length) patch.info = { ...(before?.info ?? shape.info), ...info };
    if (Object.keys(patch).length) {
      forScene.set(shape.id, { ...before, ...patch });
      patches.set(scene.id, forScene);
    }
  });

  result.areasUpdated = [...patches.values()].reduce((n, m) => n + m.size, 0);
  result.categoriesAdded = addedCategories.size;
  result.project = {
    ...project,
    startScene: start,
    categories,
    scenes: scenes.map((s) => {
      const forScene = patches.get(s.id);
      return forScene ? { ...s, shapes: s.shapes.map((sh) => (forScene.has(sh.id) ? { ...sh, ...forScene.get(sh.id) } : sh)) } : s;
    }),
  };
  return result;
}
