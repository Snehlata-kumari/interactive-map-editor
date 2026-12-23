/**
 * Landmarks and colours from a spreadsheet (client-kit/SPREADSHEET.md): two
 * sheets, both optional, found by their headers.
 *
 * - "Landmarks": a row per place and way to it: Landmark, Group, Description,
 *   X %, Y %, From, Travel, Distance, Time, Icon, Route colour. A place that is
 *   on the picture (by ID or name) is updated, a new one is added: at X / Y, or
 *   in a row at the top left to be dragged into place.
 * - "Colours": Filter, Option, Colour, and for groups of pins (Filter =
 *   "Amenities") Icon, Style, Size.
 *
 * Only filled cells change anything; nothing is removed. Pure: the dialog
 * shows the plan, then applies it as one undo step.
 */
import { BUILTIN_ICONS, BUILTIN_PREFIX } from "@/contract/icons.ts";
import { GROUP, isGroup, newGroup, PIN_STYLES, type PinStyle } from "./amenities";
import { slug } from "./draft";
import { attachRoutes, freeId, isRoute, newRoute, placesOf } from "./routes";
import type { Category, Point, Project, Scene, Shape, ShapeRoute } from "./types";

export interface SheetTable {
  name: string;
  headers: string[];
  rows: string[][];
}

export const LANDMARK_HEADERS = ["Landmark", "Group", "Description", "X %", "Y %", "From", "Travel", "Distance (km)", "Time (min)", "Icon", "Route colour"];
export const COLOUR_HEADERS = ["Filter", "Option", "Colour", "Icon", "Style", "Size"];
export const AMENITIES = "Amenities";
export const TRAVEL: Record<NonNullable<ShapeRoute["mode"]>, string> = { drive: "Car", walk: "Walk", cycle: "Bike", transit: "Public transport" };
export const STYLES: Record<PinStyle, string> = { label: "Label", badge: "Badge", glyph: "Glyph", dot: "Dot" };

/** Header and cell texts, however they are written: "Distance (km)" → "distance". */
const norm = (s: string | undefined) => (s ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9#]+/g, " ").trim();
const NAMES: Record<string, string[]> = {
  landmark: ["landmark", "landmark name"],
  id: ["id", "landmark id"],
  group: ["group", "amenity", "category", "type"],
  description: ["description", "about"],
  x: ["x"],
  y: ["y"],
  from: ["from", "route from", "start"],
  travel: ["travel", "mode", "by"],
  distance: ["distance", "distance km"],
  time: ["time", "time min", "minutes", "travel time"],
  icon: ["icon"],
  routeColour: ["route colour", "route color"],
  filter: ["filter"],
  option: ["option"],
  colour: ["colour", "color"],
  style: ["style", "icon style"],
  size: ["size", "icon size"],
};
type Name = keyof typeof NAMES;
const reader = (t: SheetTable) => {
  const at = new Map(Object.entries(NAMES).map(([k, list]) => [k, t.headers.findIndex((h) => list.includes(norm(h)))]));
  return { has: (k: Name) => at.get(k)! >= 0, cell: (row: string[], k: Name) => (at.get(k)! >= 0 ? (row[at.get(k)!] ?? "").trim() : "") };
};

export const landmarkTable = (sheets: SheetTable[]) => sheets.find((t) => reader(t).has("landmark"));
export const colourTable = (sheets: SheetTable[]) => sheets.find((t) => ["filter", "option", "colour"].every((k) => reader(t).has(k)));

const NAMED: Record<string, string> = {
  black: "#000000", white: "#ffffff", grey: "#6b7280", gray: "#6b7280", red: "#dc2626", orange: "#ea580c", amber: "#f59e0b", yellow: "#eab308", green: "#16a34a",
  teal: "#0d9488", cyan: "#0891b2", blue: "#2563eb", navy: "#1e3a8a", purple: "#7c3aed", pink: "#db2777", brown: "#92400e", gold: "#c9a227",
};
/** "#f0a", "FF00AA" or "blue" → "#rrggbb". */
export function readColour(text: string): string | undefined {
  const t = text.trim().toLowerCase();
  if (NAMED[t]) return NAMED[t];
  const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(t)?.[1];
  return hex && `#${hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex}`;
}

/** "7.8", "7.8 km", "450 m", "5 mi" → kilometres. */
export function readDistance(text: string): number | undefined {
  const m = /^(\d+(?:[.,]\d+)?)\s*(km|kilomet(?:er|re)s?|m|met(?:er|re)s?|mi|miles?)?$/i.exec(text.trim());
  if (!m) return undefined;
  const n = Number(m[1].replace(",", ".")), unit = (m[2] ?? "km").toLowerCase();
  const km = unit.startsWith("mi") ? n * 1.609344 : unit.startsWith("k") ? n : n / 1000;
  return Number(km.toFixed(3));
}

/** "12", "12 min", "1 h 15 min", "1:15" → minutes. */
export function readTime(text: string): number | undefined {
  const t = text.trim().toLowerCase();
  const clock = /^(\d+):([0-5]\d)$/.exec(t);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  const m = /^(?:(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hours?))?\s*(?:(\d+(?:\.\d+)?)\s*(?:m|min|mins|minutes?)?)?$/.exec(t);
  return m && (m[1] || m[2]) ? Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0) : undefined;
}

const MODES: [NonNullable<ShapeRoute["mode"]>, RegExp][] = [
  ["drive", /^(car|by car|drive|driving|taxi)$/],
  ["walk", /^(walk|walking|on foot|foot)$/],
  ["cycle", /^(bike|by bike|cycle|cycling|bicycle)$/],
  ["transit", /^(public transport|transit|metro|bus|train|tram)$/],
];
const readMode = (text: string) => MODES.find(([, r]) => r.test(norm(text)))?.[0];

/** A built-in icon's name or label, or an image address. */
export function readIcon(text: string): string | undefined {
  if (/^(https?:\/\/|\/)\S+$/i.test(text) || text.startsWith(BUILTIN_PREFIX)) return text;
  const t = norm(text);
  const name = Object.entries(BUILTIN_ICONS).find(([k, { label }]) => k === t || norm(label) === t || norm(label).split(" ").includes(t))?.[0];
  return name && BUILTIN_PREFIX + name;
}

export interface LandmarkPlan {
  project: Project;
  added: string[];
  updated: string[];
  /** Added without a place on the picture. */
  toPlace: string[];
  groups: string[];
  routes: number;
  colours: number;
  problems: string[];
}

const PER_ROW = 12;

/** What the workbook's landmarks (onto `sceneId`) and colours do to the project. */
export function planLandmarks(project: Project, sceneId: string, sheets: SheetTable[]): LandmarkPlan {
  const plan: LandmarkPlan = { project, added: [], updated: [], toPlace: [], groups: [], routes: 0, colours: 0, problems: [] };
  let categories = project.categories;
  let contract = project.contract;

  /** The group a cell names, made if there is none. */
  const groupFor = (name: string, icon = readIcon(name)): Category => {
    const was = categories.find((c) => isGroup(c) && (norm(c.label) === norm(name) || c.id === GROUP + slug(name)));
    if (was) return was;
    const made = newGroup({ ...project, categories }, name, { icon: icon ?? "builtin:landmark" });
    categories = [...categories, made];
    plan.groups.push(name);
    return made;
  };
  const setCategory = (id: string, patch: Partial<Category>) => {
    categories = categories.map((c) => (c.id === id ? { ...c, ...patch } : c));
  };

  const colours = colourTable(sheets);
  if (colours) {
    const { cell } = reader(colours);
    colours.rows.forEach((row, i) => {
      const [filter, option, colour, icon, style, size] = (["filter", "option", "colour", "icon", "style", "size"] as const).map((k) => cell(row, k));
      if (!option || ![colour, icon, style, size].some(Boolean)) return;
      const say = (text: string) => plan.problems.push(`${colours.name}, row ${i + 2}: ${text}`);
      const color = colour ? readColour(colour) : undefined;
      if (colour && !color) say(`“${colour}” is not a colour (use #2563eb or a name such as blue)`);
      if (["amenities", "amenity", "landmarks", "landmark", "pins"].includes(norm(filter))) {
        const patch: Partial<Category> = { ...(color && { color }) };
        if (icon) {
          const found = readIcon(icon);
          if (found) patch.icon = found;
          else say(`no built-in icon called “${icon}”`);
        }
        if (style) {
          const found = PIN_STYLES.find((s) => s.value === norm(style))?.value;
          if (found) patch.pinStyle = found;
          else say(`“${style}” is not a style (${Object.values(STYLES).join(", ")})`);
        }
        if (size) {
          const n = Math.round(Number(size));
          if (n >= 12 && n <= 72) patch.pinSize = n;
          else say(`size “${size}” must be 12 to 72`);
        }
        const group = groupFor(option);
        if (Object.entries(patch).some(([k, v]) => group[k as keyof Category] !== v)) {
          setCategory(group.id, patch);
          plan.colours++;
        }
        return;
      }
      const found = Object.entries(contract?.categories ?? {}).find(([id, c]) => norm(c.label) === norm(filter) || norm(id) === norm(filter));
      if (!found) return say(`no filter called “${filter}”`);
      const [id, def] = found;
      const o = def.options.find((x) => norm(x.label) === norm(option) || norm(x.value) === norm(option));
      if (!o) return say(`“${option}” is not an option of ${def.label}`);
      if (!color) return;
      const next = recolour({ ...project, categories, contract }, id, o.value, color);
      if (next.categories === categories && next.contract === contract) return;
      ({ categories, contract } = next);
      plan.colours++;
    });
  }

  let scene = project.scenes.find((s) => s.id === sceneId);
  const table = landmarkTable(sheets);
  if (table && scene) {
    const { cell } = reader(table);
    const started = scene;
    const put = (shape: Shape) => {
      scene = { ...scene!, shapes: scene!.shapes.some((s) => s.id === shape.id) ? scene!.shapes.map((s) => (s.id === shape.id ? shape : s)) : [...scene!.shapes, shape] };
    };
    const place = (name: string) => {
      const list = placesOf(scene!);
      return list.find((s) => s.id === name) ?? list.find((s) => norm(s.label) === norm(name)) ?? list.find((s) => norm(s.id) === norm(name));
    };
    const touched = new Set<string>();
    const ways: (() => void)[] = [];
    table.rows.forEach((row, i) => {
      const say = (text: string) => plan.problems.push(`${table.name}, row ${i + 2}: ${text}`);
      const get = (k: Name) => cell(row, k);
      const name = get("landmark");
      if (!name) return row.some((c) => c?.trim()) ? void say("no landmark name") : undefined;
      const was = (get("id") && place(get("id"))) || place(name);
      const patch: Partial<Shape> = {};
      if (get("group")) patch.category = groupFor(get("group"), readIcon(get("icon")) ?? readIcon(get("group"))).id;
      if (get("description")) patch.description = get("description");
      if (get("icon")) {
        const icon = readIcon(get("icon"));
        if (icon) patch.icon = icon;
        else say(`no built-in icon called “${get("icon")}”`);
      }
      let at: Point | undefined;
      if (get("x") || get("y")) {
        const [x, y] = [get("x"), get("y")].map((t) => (t ? Number(t.replace("%", "").replace(",", ".")) : NaN));
        if ([x, y].every((n) => n >= 0 && n <= 100)) at = [x, y];
        else say("X and Y must both be 0 to 100");
      }
      if (was?.kind === "polygon") {
        // An outline keeps its filter category; the sheet's text goes on its card.
        delete patch.category;
        delete patch.icon;
      } else if (at) patch.points = [at];
      if (was) {
        if (Object.entries(patch).some(([k, v]) => JSON.stringify(was[k as keyof Shape]) !== JSON.stringify(v))) {
          put({ ...was, ...patch });
          if (!touched.has(was.id)) plan.updated.push(name);
        }
        touched.add(was.id);
      } else {
        const n = plan.toPlace.length;
        if (!at) plan.toPlace.push(name);
        const id = freeId(scene!, get("id") || slug(name));
        put({ id, label: name, kind: "pin", points: [at ?? [4 + (n % PER_ROW) * 8, 5 + Math.floor(n / PER_ROW) * 7]], ...patch });
        plan.added.push(name);
        touched.add(id);
      }
      // Routes after every place is there: one may start at a later row.
      const [far, long, by, from] = [get("distance"), get("time"), get("travel"), get("from")];
      if (![far, long, by, from].some(Boolean)) return;
      ways.push(() => {
        const to = place(name)!;
        const distance = far ? readDistance(far) : undefined, minutes = long ? readTime(long) : undefined, mode = by ? readMode(by) : undefined;
        if (far && distance === undefined) say(`“${far}” is not a distance`);
        if (long && minutes === undefined) say(`“${long}” is not a time`);
        if (by && !mode) say(`travel “${by}” is not one of ${Object.values(TRAVEL).join(", ")}`);
        const start = from ? place(from) : undefined;
        if (!start) return say(from ? `no place called “${from}” on this picture to start from` : "“From” is empty, so no route was made");
        if (start.id === to.id) return say("the route starts and ends at the same place");
        const color = get("routeColour") ? readColour(get("routeColour")) : undefined;
        if (get("routeColour") && !color) say(`“${get("routeColour")}” is not a colour`);
        const about = Object.fromEntries(Object.entries({ mode, distance, minutes }).filter(([, v]) => v !== undefined));
        const same = scene!.shapes.filter(isRoute).filter((r) => r.route.from === start.id && r.route.to === to.id);
        const old = same.find((r) => r.route.mode === mode) ?? (same.length === 1 && (!mode || !same[0].route.mode) ? same[0] : undefined);
        const next = old ? { ...old, route: { ...old.route, ...about }, ...(color && { color }) } : { ...newRoute(scene!, start, to, about), ...(color && { color }) };
        if (old && JSON.stringify(old) === JSON.stringify(next)) return;
        put(next);
        plan.routes++;
      });
    });
    ways.forEach((w) => w());
    scene = attachRoutes(scene, started);
  } else if (table) plan.problems.push("Open the picture the landmarks are on first");

  const changed = categories !== project.categories || contract !== project.contract || scene !== project.scenes.find((s) => s.id === sceneId);
  if (changed) plan.project = { ...project, categories, ...(contract && { contract }), scenes: project.scenes.map((s) => (s.id === sceneId ? (scene as Scene) : s)) };
  return plan;
}

/** A filter option's colour, wherever the editor keeps it: its own category for
 *  the one outlines are coloured by, and the project's definitions. */
export function recolour(project: Project, category: string, value: string, color: string): Project {
  const id = `${category}:${value}`;
  const categories = project.categories.some((c) => c.id === id && c.color !== color) ? project.categories.map((c) => (c.id === id ? { ...c, color } : c)) : project.categories;
  const def = project.contract?.categories?.[category];
  if (!def || !def.options.some((o) => o.value === value && o.color !== color)) return categories === project.categories ? project : { ...project, categories };
  const contract = { ...project.contract, categories: { ...project.contract!.categories, [category]: { ...def, options: def.options.map((o) => (o.value === value ? { ...o, color } : o)) } } };
  return { ...project, categories, contract };
}
