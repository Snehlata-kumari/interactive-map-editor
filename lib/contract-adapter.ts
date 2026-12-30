/**
 * The editor's format (lib/types.ts) ⇄ the project contract (contract/, the
 * POC site's format). The contract file is the master: the editor edits the
 * part of it that it can draw, and everything else is kept as it was.
 *
 * - `fromContract(file)`: the editor's view of a contract project. Hotspots
 *   become polygons, markers pins; a hotspot's colour category is the scene's
 *   `colorBy` category (`status:sold`), a marker's its marker category
 *   (`marker:landmark`). Editor-only things (reference images, styles, lines,
 *   shape colours…) come back from the file's `editor` field.
 * - `toContract(edited, base)`: writes the edits back. Each field is compared
 *   with what `fromContract(base)` gave the editor and written only if it
 *   changed, so everything the editor doesn't model (unit data, cards,
 *   media, filters, films…) stays exactly as in `base`, by scene and shape
 *   id. A shape whose id changed is a new shape (its old data goes with the
 *   old id). Without `base`, a whole editor project is converted.
 *
 * Unchanged in, unchanged out: `toContract(fromContract(f), f)` is `f`.
 */
import type { ContractProject } from "@/contract/schema.ts";
import { attachRoutes, isRoute } from "./routes";
import { LOOK_KEYS, lookOf, sceneLook } from "./scene-look";
import type { Category, ContractPart, Orbit, PlotStyle, Point, Project, Scene, Shape, ShapeData } from "./types";

type CScene = ContractProject["scenes"][number];
type CHotspot = NonNullable<CScene["hotspots"]>[number];
type CMarker = NonNullable<CScene["markers"]>[number];
type CRoute = NonNullable<CScene["routes"]>[number];
type CGroup = NonNullable<ContractProject["markerCategories"]>[string];
type CInfo = NonNullable<CHotspot["info"]>;

/** Shape fields the contract has no place for, kept in `editor`. */
type ShapeExtra = Partial<Pick<Shape, "color" | "hidden" | "locked" | "style" | "category" | "keys">>;

/** The project fields the editor holds as `project.contract`. The category /
 *  value definitions are there to read (labels, options); their colours are
 *  edited as the editor's categories (a filter no scene colours by: here); new definitions and options (a
 *  spreadsheet's filters) are added by withDefinitions, never removed. */
const CONTRACT_PART = ["dataSource", "ui", "template", "categories", "values", "entities", "resources", "use"] as const satisfies readonly (keyof ContractPart)[];
const CONTRACT_EDITS = ["dataSource", "ui", "template", "entities", "resources", "use"] as const satisfies readonly (keyof ContractPart)[];
/** The hotspot fields the editor holds as `shape.data`. */
const SHAPE_DATA = ["categories", "values", "entity", "use", "unitRef"] as const satisfies readonly (keyof ShapeData)[];

const pick = <T extends object, K extends keyof T>(o: T, keys: readonly K[]): Partial<Pick<T, K>> | undefined => {
  const out = compact(Object.fromEntries(keys.map((k) => [k, o[k]])) as Partial<Pick<T, K>>);
  return Object.keys(out).length ? out : undefined;
};

/** What the editor keeps in the contract's `editor` field (the POC site ignores it). */
export interface EditorData {
  style?: PlotStyle;
  /** The editor's own categories (not derived from the contract's). */
  categories?: Category[];
  /** Styles set on derived categories, by category id. */
  categoryStyles?: Record<string, PlotStyle>;
  details?: Project["details"];
  scenes?: Record<
    string,
    {
      trace?: Scene["trace"];
      style?: PlotStyle;
      widthMetres?: number;
      /** Lines (the contract has none). */
      lines?: Shape[];
      shapes?: Record<string, ShapeExtra>;
      /** Shape order as `kind:id`, when it isn't hotspots, pins, lines. */
      order?: string[];
    }
  >;
}

const NEUTRAL = "#94a3b8";
const MARKER = "marker:";
const HEX = /^#[0-9a-f]{6}$/i;

/** Deep equality for JSON values; `undefined` fields count as absent. */
export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b))
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  const ka = Object.keys(ra).filter((k) => ra[k] !== undefined);
  const kb = Object.keys(rb).filter((k) => rb[k] !== undefined);
  return ka.length === kb.length && ka.every((k) => same(ra[k], rb[k]));
}

/** Copy of `o` without undefined fields (so absent stays absent in the JSON). */
function compact<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
}

/** `o` without key `k`, or undefined when nothing is left. */
function without<T>(o: Record<string, T>, k: string): Record<string, T> | undefined {
  const out = Object.fromEntries(Object.entries(o).filter(([key]) => key !== k));
  return Object.keys(out).length ? out : undefined;
}

const editorData = (p: ContractProject): EditorData => (p.editor ?? {}) as EditorData;
const shapeKey = (s: Pick<Shape, "kind" | "id">) => `${s.kind}:${s.id}`;

// ── contract → editor ───────────────────────────────────────────────────────

/** Editor categories for the contract's: one per option of every category a
 *  scene colours by, and one per marker category. */
function derivedCategories(p: ContractProject, data: EditorData): Category[] {
  const out: Category[] = [];
  const colorBy = [...new Set(p.scenes.flatMap((s) => (s.colorBy ? [s.colorBy] : [])))];
  for (const c of colorBy)
    for (const o of p.categories?.[c]?.options ?? [])
      out.push(compact({ id: `${c}:${o.value}`, label: o.label, color: o.color ?? NEUTRAL, style: data.categoryStyles?.[`${c}:${o.value}`] }));
  for (const [k, m] of Object.entries(p.markerCategories ?? {}))
    out.push(compact({ id: `${MARKER}${k}`, label: m.label, color: m.color ?? NEUTRAL, icon: m.icon, pinStyle: styleOf(m), pinSize: m.size, pinPulse: m.pulse, style: data.categoryStyles?.[`${MARKER}${k}`] }));
  return out;
}

/** How a group's pins look: its style, or what `landmark` / `compact` mean. */
const styleOf = (m: CGroup): CGroup["style"] => m.style ?? (m.landmark ? "glyph" : m.compact ? "dot" : undefined);

/** The card fields the editor shows, from a hotspot's or marker's info. */
const cardOf = (info: CInfo | undefined) =>
  compact({
    description: info?.description,
    image: info?.image,
    info: info?.rows?.length ? Object.fromEntries(info.rows.map((r) => [r.label, r.value])) : undefined,
    url: info?.cta?.href,
    media: info?.media,
  });

function shapesOf(scene: CScene, data: EditorData): Shape[] {
  const extra = data.scenes?.[scene.id];
  const hotspots = (scene.hotspots ?? []).map((h): Shape => {
    const value = scene.colorBy ? h.categories?.[scene.colorBy] : undefined;
    return compact({
      id: h.id,
      label: h.label ?? h.info?.title ?? h.id,
      kind: "polygon" as const,
      points: h.points,
      category: value !== undefined ? `${scene.colorBy}:${value}` : undefined,
      color: h.color,
      labelStyle: h.labelStyle,
      link: h.link,
      slot: h.slot,
      // The colour category is the shape's `category`, not repeated here.
      data: pick({ ...h, categories: value !== undefined && h.categories ? without(h.categories, scene.colorBy!) : h.categories }, SHAPE_DATA),
      ...cardOf(h.info),
      ...extra?.shapes?.[`polygon:${h.id}`],
    });
  });
  const pins = (scene.markers ?? []).map(
    (m): Shape =>
      compact({
        id: m.id,
        label: m.label,
        kind: "pin" as const,
        points: [m.point],
        category: m.category ? `${MARKER}${m.category}` : undefined,
        color: m.color,
        labelStyle: m.callout ? ("card" as const) : m.style,
        callout: m.callout,
        link: m.link,
        icon: m.icon,
        ...cardOf(m.info),
        ...extra?.shapes?.[`pin:${m.id}`],
      }),
  );
  const drawn = [...hotspots, ...pins];
  const routes = (scene.routes ?? []).map(
    (r): Shape => ({
      ...compact({ id: r.id, label: r.id, kind: "line" as const, points: [[0, 0], ...(r.via ?? []), [0, 0]] as Point[], color: r.color }),
      route: compact({ from: r.from, to: r.to, mode: r.mode, distance: r.distance, minutes: r.minutes }),
      ...extra?.shapes?.[`line:${r.id}`],
    }),
  );
  const all = [...drawn, ...routes, ...(extra?.lines ?? [])];
  if (!extra?.order) return all;
  const at = new Map(extra.order.map((k, i) => [k, i]));
  return all.sort((a, b) => (at.get(shapeKey(a)) ?? Infinity) - (at.get(shapeKey(b)) ?? Infinity));
}

/** The editor's view of a contract project. */
export function fromContract(p: ContractProject): Project {
  const data = editorData(p);
  return compact({
    title: p.name,
    startScene: p.rootScene,
    categories: [...derivedCategories(p, data), ...(data.categories ?? [])],
    style: data.style,
    details: data.details,
    contract: pick(p, CONTRACT_PART),
    routes: p.routes,
    scenes: p.scenes.map((s): Scene => {
      const extra = data.scenes?.[s.id];
      const scene: Scene = compact({
        id: s.id,
        title: s.title,
        image: s.image,
        width: s.size?.[0] ?? 0,
        height: s.size?.[1] ?? 0,
        video: s.video,
        orbit: s.orbit as Orbit | undefined,
        shapes: shapesOf(s, data),
        trace: extra?.trace,
        widthMetres: extra?.widthMetres,
        style: extra?.style,
        colorBy: s.colorBy,
        filters: s.filters,
        look: sceneLook(s),
        films: s.films,
        angles: s.angles,
      });
      return s.routes?.length ? attachRoutes(scene) : scene;
    }),
  });
}

// ── editor → contract ───────────────────────────────────────────────────────

/** A copy of `base` with `key` set to the edited value if it differs from what the editor was given. */
function patch<T extends object, K extends keyof T>(base: T, key: K, edited: T[K] | undefined, given: T[K] | undefined): T {
  if (same(edited, given)) return base;
  const out = { ...base };
  if (edited === undefined) delete out[key];
  else out[key] = edited as T[K];
  return out;
}

/** The card fields written back into info (only those the editor changed). */
function infoWith(info: CInfo | undefined, shape: Shape, given: Shape | undefined): CInfo | undefined {
  let out: CInfo = { ...info };
  out = patch(out, "description", shape.description, given?.description);
  out = patch(out, "image", shape.image, given?.image);
  if (!same(shape.info, given?.info)) {
    const rows = Object.entries(shape.info ?? {}).map(([label, value]) => ({ label, value }));
    out = patch(out, "rows", rows.length ? rows : undefined, info?.rows);
  }
  if (!same(shape.url, given?.url)) out = patch(out, "cta", shape.url ? { label: info?.cta?.label ?? "Open", href: shape.url } : undefined, info?.cta);
  // Only ever set or replaced: an absent list means "not known here", not "remove".
  if (shape.media) out = patch(out, "media", shape.media, given?.media);
  return Object.keys(out).length ? out : undefined;
}

/** The hotspot's categories with the unit data's edits, except the scene's
 *  colour category (`colorBy`), which the shape's `category` decides. */
function dataCategories(h: CHotspot, shape: Shape, given: Shape | undefined, colorBy: string | undefined) {
  const others = (c: Record<string, string> | undefined) => (c && colorBy ? Object.fromEntries(Object.entries(c).filter(([k]) => k !== colorBy)) : c ?? {});
  if (same(others(shape.data?.categories), others(given?.data?.categories))) return h.categories;
  const out = { ...others(shape.data?.categories) };
  if (colorBy && h.categories?.[colorBy] !== undefined) out[colorBy] = h.categories[colorBy];
  return Object.keys(out).length ? out : undefined;
}

/** A shape's category back as the contract's data: [colorBy category, option] or a marker category. */
function hotspotCategories(h: CHotspot, shape: Shape, given: Shape | undefined, colorBy: string | undefined) {
  if (same(shape.category, given?.category) || !colorBy) return h.categories;
  const categories = { ...h.categories };
  if (shape.category?.startsWith(`${colorBy}:`)) categories[colorBy] = shape.category.slice(colorBy.length + 1);
  else delete categories[colorBy];
  return Object.keys(categories).length ? categories : undefined;
}

/** `base` with the category / value definitions and options added in the editor, and its options' new colours. */
function withDefinitions(base: ContractProject, added: ContractPart | undefined): ContractProject {
  let categories = base.categories;
  let values = base.values;
  for (const [id, c] of Object.entries(added?.categories ?? {})) {
    const was = categories?.[id];
    const options = c.options.filter((o) => !was?.options.some((x) => x.value === o.value));
    const recoloured = was && was.options.map((o) => {
      const color = c.options.find((x) => x.value === o.value)?.color;
      return color && color !== o.color ? { ...o, color } : o;
    });
    if (was && recoloured!.some((o, i) => o !== was.options[i])) categories = { ...categories, [id]: { ...was, options: [...recoloured!, ...options] } };
    else if (!was) categories = { ...categories, [id]: c };
    else if (options.length) categories = { ...categories, [id]: { ...was, options: [...was.options, ...options] } };
  }
  for (const [id, v] of Object.entries(added?.values ?? {})) if (!values?.[id]) values = { ...values, [id]: v };
  return categories === base.categories && values === base.values ? base : compact({ ...base, categories, values });
}

/** Writes the editor's edits back onto `base` (see the top of this file). */
export function toContract(edited: Project, base?: ContractProject): ContractProject {
  const from: ContractProject = base ? withDefinitions(base, edited.contract) : { name: edited.title, rootScene: edited.startScene, scenes: [] };
  const given = fromContract(from);
  const derived = new Map(derivedCategories(from, editorData(from)).map((c) => [c.id, c]));
  const data: EditorData = {};

  let out: ContractProject = { ...from };
  out = patch(out, "name", edited.title, given.title);
  out = patch(out, "rootScene", edited.startScene, given.startScene);

  // Categories: derived ones write their label / colour / icon back; the rest stay the editor's.
  const editedCategories = new Map(edited.categories.map((c) => [c.id, c]));
  const categories = { ...from.categories };
  const markerCategories = { ...from.markerCategories };
  for (const [id, was] of derived) {
    const c = editedCategories.get(id);
    if (!c) {
      // A removed group of pins is gone (its pins lost it in the editor); a filter's option stays.
      if (id.startsWith(MARKER)) delete markerCategories[id.slice(MARKER.length)];
      continue;
    }
    if (c.style) (data.categoryStyles ??= {})[id] = c.style;
    if (same(compact({ ...c, style: undefined }), compact({ ...was, style: undefined }))) continue;
    if (id.startsWith(MARKER)) {
      const k = id.slice(MARKER.length);
      markerCategories[k] = compact({ ...markerCategories[k], label: c.label, color: c.color, icon: c.icon, size: c.pinSize, pulse: c.pinPulse, ...(c.pinStyle !== was.pinStyle && { style: c.pinStyle }) });
    } else {
      const [cat, value] = [id.slice(0, id.indexOf(":")), id.slice(id.indexOf(":") + 1)];
      const category = categories[cat];
      if (category) categories[cat] = { ...category, options: category.options.map((o) => (o.value === value ? { ...o, label: c.label, color: c.color } : o)) };
    }
  }
  if (from.categories) out.categories = categories;
  // Groups of pins made here, and the editor's own categories used by pins
  // (generated amenity types): the POC site draws pins by their group.
  const kindsOf = (id: string) => new Set(edited.scenes.flatMap((s) => s.shapes.filter((x) => x.category === id).map((x) => (x.kind === "pin" ? "pin" : "other"))));
  const own: Category[] = [];
  const pinGroups = new Map<string, string>();
  for (const c of edited.categories) {
    if (derived.has(c.id)) continue;
    const group = c.id.startsWith(MARKER);
    const used = kindsOf(c.id);
    if (group || used.has("pin")) {
      const k = group ? c.id.slice(MARKER.length) : c.id;
      markerCategories[k] = compact({ label: c.label, color: c.color, icon: c.icon, style: c.pinStyle, size: c.pinSize, pulse: c.pinPulse });
      if (c.style) (data.categoryStyles ??= {})[`${MARKER}${k}`] = c.style;
      pinGroups.set(c.id, k);
    }
    if (!group && (!used.has("pin") || used.has("other"))) own.push(c);
  }
  if (from.markerCategories || Object.keys(markerCategories).length) out.markerCategories = markerCategories;
  if (own.length) data.categories = own;
  if (edited.style) data.style = edited.style;
  if (edited.details && Object.keys(edited.details).length) data.details = edited.details;
  out = patch(out, "routes", edited.routes, given.routes);
  for (const key of CONTRACT_EDITS) out = patch(out, key, edited.contract?.[key], given.contract?.[key]);
  // A new project (no base) takes its definitions as they are.
  if (!base) for (const key of ["categories", "values"] as const) out = patch(out, key, edited.contract?.[key], undefined);

  const baseScenes = new Map(from.scenes.map((s) => [s.id, s]));
  const givenScenes = new Map(given.scenes.map((s) => [s.id, s]));
  out.scenes = edited.scenes.map((s): CScene => {
    const was = givenScenes.get(s.id);
    let scene: CScene = baseScenes.get(s.id) ?? { id: s.id, title: s.title, image: s.image };
    scene = patch(scene, "title", s.title, was?.title);
    scene = patch(scene, "image", s.image, was?.image);
    if (!was || s.width !== was.width || s.height !== was.height) {
      scene = { ...scene, size: [s.width, s.height] };
      if (!s.width || !s.height) delete scene.size;
    }
    scene = patch(scene, "video", s.video, was?.video);
    if (s.colorBy) scene = patch(scene, "colorBy", s.colorBy, was?.colorBy);
    if (s.filters) scene = patch(scene, "filters", s.filters, was?.filters);
    if (s.films) scene = patch(scene, "films", s.films.length ? s.films : undefined, was?.films);
    if (s.angles) scene = patch(scene, "angles", s.angles.length > 1 ? s.angles : undefined, was?.angles);
    if (s.look) for (const key of LOOK_KEYS) scene = patch(scene, key, s.look[key], was?.look?.[key]);
    if (!same(s.orbit, was?.orbit)) scene = patch(scene, "orbit", s.orbit as CScene["orbit"], undefined);

    const extra: NonNullable<EditorData["scenes"]>[string] = {};
    if (s.trace) extra.trace = s.trace;
    if (s.style) extra.style = s.style;
    if (s.widthMetres) extra.widthMetres = s.widthMetres;
    const givenShapes = new Map((was?.shapes ?? []).map((x) => [shapeKey(x), x]));
    const baseHotspots = new Map((scene.hotspots ?? []).map((h) => [h.id, h]));
    const baseMarkers = new Map((scene.markers ?? []).map((m) => [m.id, m]));
    const hotspots: CHotspot[] = [];
    const markers: CMarker[] = [];
    const lines: Shape[] = [];
    const routes: CRoute[] = [];
    const baseRoutes = new Map((scene.routes ?? []).map((r) => [r.id, r]));
    const placeIds = new Set(s.shapes.filter((x) => x.kind !== "line").map((x) => x.id));

    for (const shape of s.shapes) {
      const before = givenShapes.get(shapeKey(shape));
      // Shape fields with no place in the contract (its colours are #rrggbb).
      const ownColor = shape.color && HEX.test(shape.color) ? shape.color : undefined;
      const kept = compact<ShapeExtra>({ color: ownColor ? undefined : shape.color, hidden: shape.hidden, locked: shape.locked, style: shape.style, keys: shape.keys });
      if (isRoute(shape) && placeIds.has(shape.route.from) && placeIds.has(shape.route.to)) {
        let r: CRoute = baseRoutes.get(shape.id) ?? { id: shape.id, from: shape.route.from, to: shape.route.to };
        for (const key of ["from", "to", "mode", "distance", "minutes"] as const) r = patch(r, key, shape.route[key], before?.route?.[key]);
        const via = shape.points.slice(1, -1);
        r = patch(r, "via", via.length ? via : undefined, baseRoutes.get(shape.id)?.via);
        const color = shape.color && HEX.test(shape.color) ? shape.color : undefined;
        r = patch(r, "color", color, before?.color);
        routes.push(r);
        const look = compact<ShapeExtra>({ hidden: shape.hidden, locked: shape.locked, style: shape.style, category: shape.category });
        if (Object.keys(look).length) (extra.shapes ??= {})[shapeKey(shape)] = look;
        continue;
      }
      if (shape.kind === "line") {
        lines.push(shape);
        continue;
      }
      if (shape.kind === "polygon") {
        let h: CHotspot = baseHotspots.get(shape.id) ?? { id: shape.id, points: shape.points };
        h = patch(h, "points", shape.points, before?.points);
        h = patch(h, "label", shape.label, before?.label);
        h = patch(h, "color", ownColor, h.color);
        const name = shape.labelStyle;
        if (name) h = patch(h, "labelStyle", name === "none" || name === "tag" || name === "callout" ? name : undefined, h.labelStyle);
        h = patch(h, "link", shape.link, before?.link);
        h = patch(h, "slot", shape.slot, before?.slot);
        for (const key of ["values", "entity", "use"] as const) h = patch(h, key, shape.data?.[key], before?.data?.[key]);
        if (shape.data?.unitRef) h = patch(h, "unitRef", shape.data.unitRef, before?.data?.unitRef);
        h = patch(h, "categories", dataCategories(h, shape, before, scene.colorBy), h.categories);
        h = patch(h, "categories", hotspotCategories(h, shape, before, scene.colorBy), h.categories);
        h = patch(h, "info", infoWith(h.info, shape, before), h.info);
        // A colour category the contract can't hold (not the scene's colorBy) stays the editor's.
        if (shape.category && !(scene.colorBy && shape.category.startsWith(`${scene.colorBy}:`))) kept.category = shape.category;
        hotspots.push(h);
      } else {
        let m: CMarker = baseMarkers.get(shape.id) ?? { id: shape.id, point: shape.points[0] ?? [50, 50], label: shape.label };
        m = patch(m, "point", shape.points[0] as Point, before?.points[0]);
        m = patch(m, "label", shape.label, before?.label);
        m = patch(m, "color", ownColor, m.color);
        const pin = shape.labelStyle;
        if (pin) {
          // The photo card stands for a scene to go to, so it needs one (and shows its picture unless it has its own).
          const photo = shape.callout?.image || edited.scenes.find((x) => x.id === shape.link)?.image;
          const { subtitle, cta } = shape.callout ?? {};
          m = patch(m, "callout", pin === "card" && photo && shape.link ? compact({ image: photo, subtitle: subtitle || undefined, cta: cta || undefined }) : undefined, m.callout);
          if (pin !== "card") m = patch(m, "style", pin === "label" || pin === "badge" || pin === "glyph" || pin === "dot" ? pin : undefined, m.style);
        }
        m = patch(m, "link", shape.link, before?.link);
        m = patch(m, "icon", shape.icon, before?.icon);
        // (a generated group kept in `editor` by an older save becomes a real one)
        if (!same(shape.category, before?.category) || pinGroups.has(shape.category ?? "")) {
          const k = shape.category && (derived.has(shape.category) && shape.category.startsWith(MARKER) ? shape.category.slice(MARKER.length) : pinGroups.get(shape.category));
          m = patch(m, "category", k, m.category);
        }
        if (shape.category && !shape.category.startsWith(MARKER) && !pinGroups.has(shape.category)) kept.category = shape.category;
        m = patch(m, "info", infoWith(m.info, shape, before), m.info);
        markers.push(m);
      }
      if (Object.keys(kept).length) (extra.shapes ??= {})[shapeKey(shape)] = kept;
    }
    // Rebuilt in the edited order, from the base's own objects where unchanged.
    if (hotspots.length || scene.hotspots) scene = { ...scene, hotspots };
    if (markers.length || scene.markers) scene = { ...scene, markers };
    if (routes.length || scene.routes) scene = { ...scene, routes };
    if (lines.length) extra.lines = lines;
    const order = s.shapes.map(shapeKey);
    const canonical = [...hotspots.map((h) => `polygon:${h.id}`), ...markers.map((m) => `pin:${m.id}`), ...routes.map((r) => `line:${r.id}`), ...lines.map(shapeKey)];
    if (!same(order, canonical)) extra.order = order;
    if (Object.keys(extra).length) (data.scenes ??= {})[s.id] = extra;
    return scene;
  });

  if (Object.keys(data).length) out.editor = data as Record<string, unknown>;
  else delete out.editor;
  return out;
}

/**
 * An editor-format project for the POC viewer (its preview): `toContract`,
 * plus what the viewer needs to show it as the editor does. Outlines are
 * coloured by their editor category (a contract category "category" that
 * each scene with categorised outlines colours by; pins are already grouped by
 * theirs), with those categories as filters, a show / hide bar for the groups
 * of pins and the editor's Plot look, unless the scene says otherwise; hidden
 * shapes left out. One-way: not saved anywhere.
 */
export function toPreviewContract(edited: Project): ContractProject {
  const out = toContract(edited);
  const byId = new Map(edited.categories.map((c) => [c.id, c]));
  const used = new Set<string>();
  out.scenes = out.scenes.map((scene, i) => {
    const shapes = new Map(edited.scenes[i].shapes.map((s) => [`${s.kind}:${s.id}`, s]));
    const hotspots = (scene.hotspots ?? [])
      .filter((h) => !shapes.get(`polygon:${h.id}`)?.hidden)
      .map((h) => {
        const category = shapes.get(`polygon:${h.id}`)?.category;
        if (!category || !byId.has(category)) return h;
        used.add(category);
        return { ...h, categories: { ...h.categories, category } };
      });
    const markers = (scene.markers ?? []).filter((m) => !shapes.get(`pin:${m.id}`)?.hidden);
    const gone = new Set(edited.scenes[i].shapes.filter((s) => s.hidden).map((s) => s.id));
    const routes = scene.routes?.filter((r) => ![r.id, r.from, r.to].some((id) => gone.has(id)));
    const colored = hotspots.some((h) => h.categories?.category);
    const filters = scene.filters ?? { categories: ["category"], search: true };
    return compact({
      ...scene,
      ...lookOf(edited, edited.scenes[i]),
      hotspots: scene.hotspots && hotspots,
      markers: scene.markers && markers,
      routes,
      colorBy: colored ? "category" : scene.colorBy,
      filters: colored ? filters : undefined,
      markerFilter: scene.markerFilter ?? (markers.some((m) => m.category) || undefined),
    });
  });
  if (edited.ui) out.ui = edited.ui;
  if (used.size)
    out.categories = {
      ...out.categories,
      category: { label: "Category", options: [...used].map((id) => ({ value: id, label: byId.get(id)!.label, color: byId.get(id)!.color })) },
    };
  return out;
}

/** `toContract`'s output as visitors get it: what is hidden in the editor left out. */
export function forVisitors(out: ContractProject): ContractProject {
  const data = editorData(out);
  return {
    ...out,
    scenes: out.scenes.map((s) => {
      const gone = new Set(Object.entries(data.scenes?.[s.id]?.shapes ?? {}).filter(([, x]) => x.hidden).map(([key]) => key));
      if (!gone.size) return s;
      const places = new Set([...gone].filter((k) => !k.startsWith("line:")).map((k) => k.slice(k.indexOf(":") + 1)));
      return compact({
        ...s,
        hotspots: s.hotspots?.filter((h) => !gone.has(`polygon:${h.id}`)),
        markers: s.markers?.filter((m) => !gone.has(`pin:${m.id}`)),
        routes: s.routes?.filter((r) => !gone.has(`line:${r.id}`) && !places.has(r.from) && !places.has(r.to)),
      });
    }),
  };
}

/** Every `asset:<id>` string swapped for that file's path. */
function withPaths<T>(node: T, assets: NonNullable<ContractProject["assets"]>): T {
  if (typeof node === "string") return (node.startsWith("asset:") ? (assets[node.slice(6)]?.path ?? node) : node) as T;
  if (Array.isArray(node)) return node.map((x: unknown) => withPaths(x, assets)) as T;
  if (node && typeof node === "object") return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, withPaths(v, assets)])) as T;
  return node;
}

/**
 * A contract file opened by hand (File → Open): the editor's view of it, and the
 * file it came from. The editor shows paths, not `asset:` references, so both use
 * paths; then nothing points at a table the saved project may not have.
 */
export function openContract(file: ContractProject): { project: Project; base: ContractProject } {
  const base = withPaths(file, file.assets ?? {});
  return { project: fromContract(base), base };
}

/** A parsed project file: is it the contract's format (vs the editor's own)? */
export const isContractProject = (json: unknown): json is ContractProject =>
  !!json && typeof json === "object" && "rootScene" in json && "name" in json && Array.isArray((json as { scenes?: unknown }).scenes);
