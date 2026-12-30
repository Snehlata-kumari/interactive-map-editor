/**
 * A complete draft (lib/draft.ts) → a new project in the POC site's format
 * (contract v1), all from the template: no template is named here.
 *
 * - Project fields go where their `target` says (name, about.developer,
 *   theme.brand…); category / value fields become the project's category and
 *   value definitions.
 * - An item whose files include its view (an asset used as `scene-image`,
 *   `scene-video` or `orbit-video`) gets a scene; the others are shown on the
 *   nearest scene above. Each item becomes an entity, and a hotspot or marker
 *   on its parent's scene (the level's `shape`, in the label style chosen for it) carrying its data and a link
 *   to its own scene. Shapes are not traced yet: hotspots start as small
 *   labelled squares in a row, markers as points, to be redrawn in the editor.
 * - Optional views only when their files were given: another side becomes a
 *   scene of its own joined by `angles` (Change View), with the same outlines
 *   to place; day / night videos become the scene's `films`.
 * - A floor plan is shown whole, with the features the template offers: its
 *   floor number (from its data or its name) for the floor picker, Explore Plan.
 * - Shared media become `resources` and `use`; project rules naming media of
 *   one building move onto that building (the contract allows project rules
 *   only for project media; the result is the same). A unit's card lists the
 *   slots that resolve for it.
 * - A villa or unit whose level's slots name a `page` part gets its full page
 *   (`details`, following the outline's data and the shared media): on its own
 *   scene when it has a picture, else behind its card's View details.
 * - Landmark icons become pins on their item's scene, named after the files.
 * - Files: every path goes through `fileSrc` (the caller copies the draft's
 *   uploads into the project's own folder and says where each went).
 *
 * Pure: the route (app/api/drafts/[id]/create) copies files, validates the
 * result with the contract and writes it.
 */
import { CONTRACT_VERSION } from "@/contract/version.ts";
import type { ContractHotspot, ContractMedia, ContractMediaEntry, ContractProject, ContractResourceRule, ContractScene } from "@/contract/schema.ts";
import { resourceFor, SCENE_USES, slotsOf, slug, type Draft, type DraftEntity, type DraftFile } from "./draft";
import { withFilm } from "./scene-films";
import type { ContractTemplate } from "./templates/manifest";

type Field = ContractTemplate["fields"][string][number];
type Details = NonNullable<ContractScene["details"]>;
type ContractMarker = NonNullable<ContractScene["markers"]>[number];

export interface Built {
  project: ContractProject;
  /** Things the editor still has to do (trace, set up an orbit…), in plain words. */
  notes: string[];
  /** What stops the project being made. */
  errors: string[];
}

const SQUARE = 3;
const GAP = 1;

/** Sets `value` at a dotted path ("about.developer"). */
function setPath(target: Record<string, unknown>, dotted: string, value: unknown) {
  const keys = dotted.split(".");
  let at = target;
  for (const k of keys.slice(0, -1)) at = (at[k] ??= {}) as Record<string, unknown>;
  at[keys[keys.length - 1]] = value;
}

/** A form value as the project stores it (JSON fields parsed; empty → nothing). */
function stored(f: Field, v: Draft["values"][string] | undefined): unknown {
  if (v === undefined || v === "" || (Array.isArray(v) && !v.length)) return undefined;
  if (f.kind === "json" && typeof v === "string") return JSON.parse(v) as unknown;
  if (f.kind === "rows" && Array.isArray(v)) return v.filter((r) => typeof r === "object" && r.label.trim());
  if (f.kind === "boolean") return v === true ? true : undefined;
  return v;
}

/** What a file is in a media list. */
function mediaType(mime: string, hint?: string): ContractMedia["type"] {
  if (hint === "tour" || hint === "video" || hint === "pdf" || hint === "model" || hint === "image") return hint;
  if (mime === "application/pdf") return "pdf";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("model/")) return "model";
  return "image";
}

/** A floor's number: its own data, else from its name ("Floor 12", "12th floor", "Ground floor", "Basement 1"). */
export function floorNumber(e: Pick<DraftEntity, "label" | "values">): number | undefined {
  if (e.values?.floor !== undefined) return e.values.floor;
  const n = /\d+/.exec(e.label);
  if (/\bbasement\b|^b\d+$/i.test(e.label.trim())) return -(n ? Number(n[0]) : 1);
  if (n) return Number(n[0]);
  return /\bground\b|^gf?$/i.test(e.label.trim()) ? 0 : undefined;
}

/** Squares in rows from the top-left: the n-th untraced outline. */
function square(n: number): [number, number][] {
  const perRow = Math.floor((100 - 2 * GAP) / (SQUARE + GAP));
  const x = GAP + (n % perRow) * (SQUARE + GAP);
  const y = GAP + Math.floor(n / perRow) * (SQUARE + GAP);
  return [
    [x, y],
    [x + SQUARE, y],
    [x + SQUARE, y + SQUARE],
    [x, y + SQUARE],
  ];
}

export function buildProject(t: ContractTemplate, d: Draft, fileSrc: (f: DraftFile) => string): Built {
  const notes: string[] = [];
  const errors: string[] = [];
  const project: ContractProject = { schemaVersion: CONTRACT_VERSION, template: { id: t.id, version: t.version }, name: "", rootScene: "", scenes: [] };
  const loose = project as unknown as Record<string, unknown>;

  // Project, branding and settings fields, where their targets say.
  for (const f of [...(t.project ?? []), ...(t.branding ?? []), ...(t.settings ?? [])]) {
    if (!f.target) continue;
    try {
      const v = stored(f, d.values[f.id]);
      if (v !== undefined) setPath(loose, f.target, v);
    } catch {
      errors.push(`${f.label}: not valid JSON`);
    }
  }
  if (!project.name) errors.push("The project needs a name");

  // Data definitions: every level's category and value fields.
  for (const l of t.levels)
    for (const f of t.fields[l.type] ?? []) {
      if (f.kind === "category" && !project.categories?.[f.id]) project.categories = { ...project.categories, [f.id]: { label: f.label, options: (f.options ?? []).map((o) => ({ ...o })) } };
      if (f.kind === "value" && !project.values?.[f.id]) project.values = { ...project.values, [f.id]: { label: f.label, ...(f.unit && { unit: f.unit }), ...(f.prefix && { prefix: f.prefix }) } };
    }

  // Project files: the gallery and the brochure.
  for (const a of t.assets.filter((x) => x.level === "project")) {
    const files = d.files.filter((f) => f.asset === `project/${a.id}` && !f.entity && !f.resource);
    if (!files.length) continue;
    if (a.use === "gallery") project.gallery = files.map((f) => ({ type: mediaType(f.mime), src: fileSrc(f) }));
    else if (a.use === "brochure") project.about = { ...project.about, brochure: fileSrc(files[0]) };
    else notes.push(`${a.label}: kept in the project's folder; add it where it belongs in the editor`);
  }

  // Files of an item with no place of their own yet: say so, rather than drop them silently.
  for (const a of t.assets) if (a.level !== "project" && !a.use && d.files.some((f) => f.asset === `${a.level}/${a.id}`)) notes.push(`${a.label}: not placed automatically; add ${a.multiple ? "them" : "it"} where needed in the editor`);

  // Shared media.
  const resources = d.resources ?? [];
  if (resources.length)
    project.resources = Object.fromEntries(
      resources.map((r) => {
        const kind = t.resources?.find((k) => k.kind === r.kind);
        const hint = kind?.items.length === 1 ? kind.items[0] : undefined;
        const items = d.files.filter((f) => f.resource === r.id).map((f) => ({ type: mediaType(f.mime, hint), src: fileSrc(f), label: r.label }));
        return [r.id, { kind: r.kind, label: r.label, scope: r.scope, items }];
      }),
    );
  const scopeOf = new Map(resources.map((r) => [r.id, r.scope]));
  const entityUse = new Map<string, NonNullable<DraftEntity["use"]>>(d.entities.filter((e) => e.use).map((e) => [e.id, { ...e.use }]));
  for (const [slot, choice] of Object.entries(d.use ?? {})) {
    const rules: ContractResourceRule[] = typeof choice === "string" ? [{ resource: choice }] : choice;
    const isProject = (r: ContractResourceRule) => (scopeOf.get(r.resource) ?? "project") === "project";
    if (rules.some(isProject)) (project.use ??= {})[slot] = rules.filter(isProject);
    // A rule naming one building's media goes onto that building, with the
    // project's rules beside it, so they compete on how specific they are as
    // they did in the form (a nearer list would otherwise always win).
    for (const scope of new Set(rules.filter((r) => !isProject(r)).map((r) => scopeOf.get(r.resource)!))) {
      const own = entityUse.get(scope) ?? {};
      if (typeof own[slot] === "string") continue; // its own plain choice wins there anyway
      own[slot] = rules.filter((r) => isProject(r) || scopeOf.get(r.resource) === scope);
      entityUse.set(scope, own);
    }
  }

  // Scenes: one per item with its view.
  const byId = new Map(d.entities.map((e) => [e.id, e]));
  const level = (type: string) => t.levels.find((l) => l.type === type);
  const viewFiles = (e: DraftEntity) => t.assets.filter((a) => a.level === e.type && a.use && SCENE_USES.has(a.use)).flatMap((a) => d.files.filter((f) => f.asset === `${a.level}/${a.id}` && f.entity === e.id).map((f) => ({ a, f })));
  const sceneOf = new Map<string, ContractScene>();
  const stillSrc = (f: DraftFile) => f.still && fileSrc({ ...f, src: f.still.src });
  const pictureOf = (f: DraftFile): Pick<ContractScene, "image" | "size"> => {
    const of = f.mime.startsWith("video/") ? f.still : f;
    return { image: f.mime.startsWith("video/") ? (stillSrc(f) ?? "") : fileSrc(f), ...(of?.width && of.height && { size: [of.width, of.height] }) };
  };
  /** Its name, with its parent's when another item has the same ("Tower B · Floor 1"). */
  const named = (e: DraftEntity) => {
    const up = e.parent ? byId.get(e.parent) : undefined;
    return up && d.entities.some((x) => x !== e && x.type === e.type && x.label === e.label) ? `${up.label} · ${e.label}` : e.label;
  };
  /** An item's other sides, by its id: scenes beside its own. */
  const sidesOf = new Map<string, ContractScene[]>();
  const taken = new Set(d.entities.map((e) => e.id));
  /** Files of an item for a use the template has at its level, in the template's order. */
  const filesFor = (e: DraftEntity, use: string) => t.assets.filter((a) => a.level === e.type && a.use === use).map((a) => ({ a, files: d.files.filter((f) => f.asset === `${a.level}/${a.id}` && f.entity === e.id) }));
  for (const e of d.entities) {
    const views = viewFiles(e);
    if (!views.length) continue;
    const image = views.find((v) => v.a.use === "scene-image");
    const video = views.find((v) => v.a.use === "scene-video");
    const orbit = views.find((v) => v.a.use === "orbit-video");
    // The picture shapes are traced on: the image given, else the video's first frame.
    const scene: ContractScene = { id: e.id, title: e.label, ...pictureOf((image ?? orbit ?? video)!.f) };
    if (video) scene.video = fileSrc(video.f);
    if (orbit?.f.frames) {
      scene.orbit = { video: fileSrc(orbit.f), frames: orbit.f.frames };
      notes.push(`${e.label}: visitors can turn it; draw its floors or units on the video in the editor`);
    } else if (orbit) notes.push(`${e.label}: set up its turning video in the editor (Views & video); the file is in the project's folder`);
    if (!scene.image && video) notes.push(`${e.label}: add a still of the video as the scene image in the editor, to trace on`);
    const more = views.filter((v) => v.a.use === "scene-image").slice(1);
    if (more.length) notes.push(`${e.label}: ${more.length} more view${more.length > 1 ? "s" : ""} uploaded; the first is the scene, the rest are in the project's folder`);
    if (level(e.type)?.scene === "floorplan") {
      scene.fit = "contain";
      if (t.features.includes("explore-plan")) scene.explore = "Explore Plan";
      if (t.features.includes("floor-picker")) {
        const n = floorNumber(e);
        if (n !== undefined) scene.floor = n;
        else notes.push(`${named(e)}: no floor number in its name, so it isn't in the floor picker`);
      }
    }
    for (const time of ["day", "night"] as const) {
      const film = filesFor(e, `${time}-film`).flatMap((x) => x.files)[0];
      if (film) scene.films = withFilm(scene.films, time, { video: fileSrc(film), ...(film.still && { poster: stillSrc(film)! }) });
    }
    const sound = filesFor(e, "scene-audio").flatMap((x) => x.files)[0];
    if (sound) scene.audio = fileSrc(sound);
    const sides: { label: string; scene: ContractScene }[] = [];
    for (const { a, files } of filesFor(e, "side-view"))
      for (const [n, f] of files.entries()) {
        const label = `${a.view ?? a.label}${files.length > 1 ? ` ${n + 1}` : ""}`;
        let id = `${e.id}-${slug(label)}`;
        for (let i = 2; taken.has(id); i++) id = `${e.id}-${slug(label)}-${i}`;
        taken.add(id);
        const isVideo = f.mime.startsWith("video/");
        const side: ContractScene = { id, title: `${e.label} · ${label}`, ...pictureOf(f) };
        if (isVideo) side.video = fileSrc(f);
        if (!side.image) notes.push(`${side.title}: add a still of the video as the scene image in the editor, to trace on`);
        sides.push({ label, scene: side });
      }
    if (sides.length) {
      const angles = [{ label: views[0].a.view ?? "Front View", scene: e.id }, ...sides.map((s) => ({ label: s.label, scene: s.scene.id }))];
      for (const s of [scene, ...sides.map((x) => x.scene)]) s.angles = angles.map((x) => ({ ...x }));
      sidesOf.set(e.id, sides.map((s) => s.scene));
    }
    sceneOf.set(e.id, scene);
  }
  /** The nearest scene above an item (its own excluded). */
  const sceneAbove = (e: DraftEntity) => {
    for (let at = e.parent ? byId.get(e.parent) : undefined; at; at = at.parent ? byId.get(at.parent) : undefined) if (sceneOf.has(at.id)) return sceneOf.get(at.id);
    return undefined;
  };
  const roots = [...sceneOf.values()].filter((s) => !sceneAbove(byId.get(s.id)!));
  if (!sceneOf.size) errors.push("No item has a view yet: upload the image its level is shown on");
  for (const s of sceneOf.values()) {
    const up = sceneAbove(byId.get(s.id)!);
    if (up) s.parent = up.id;
  }
  // Several views at the top: the map opens on the chosen one (else the
  // first); the others are reached from it by markers, placed like untraced outlines.
  const start = roots.find((s) => s.id === d.start) ?? roots[0];
  project.rootScene = start?.id ?? "";
  const others = roots.filter((s) => s !== start);
  for (const [n, s] of others.entries()) {
    s.parent = start.id;
    const [x, y] = square(n)[0];
    (start.markers ??= []).push({ id: s.id, label: s.title, point: [x + SQUARE / 2, y + SQUARE / 2], link: s.id });
  }
  if (others.length)
    notes.push(`${start.title}: ${others.length} marker${others.length > 1 ? "s" : ""} to the other top views (${others.map((s) => s.title).join(", ")}), put in a row at the top left: move them where they belong`);

  /** An item's page: what its slots and data fill, and where it is; none without a picture for it. */
  const pageOf = (e: DraftEntity, host: ContractScene): Details | undefined => {
    const parts = slotsOf(t).filter((s) => s.level === e.type && s.page);
    if (!parts.length) return undefined;
    const pictures = (part: string) => {
      const slot = parts.find((s) => s.page === part);
      const id = slot && resourceFor(d, e.id, slot.id).resource;
      return id ? (project.resources?.[id]?.items ?? []).filter((m) => m.type === "image").map((m) => m.src) : [];
    };
    const own = sceneOf.get(e.id);
    const image = own?.image || ["interior", "gallery", "plan"].flatMap(pictures)[0];
    if (!image) return undefined;
    const slots = Object.fromEntries(parts.map((s) => [s.page!, s.id]));
    const location: { label: string; value: string }[] = [];
    for (let at = e.parent ? byId.get(e.parent) : undefined; at; at = at.parent ? byId.get(at.parent) : undefined) location.unshift({ label: level(at.type)?.label ?? at.type, value: at.label });
    if (project.about?.location && !location.some((r) => r.label === "Location")) location.unshift({ label: "Location", value: project.about.location });
    const photos = own ? [own.image, ...(sidesOf.get(e.id) ?? []).map((s) => s.image)].filter(Boolean) : [];
    if (!own) {
      const part = ["interior", "gallery", "plan"].find((p) => pictures(p).length)!;
      slots.image = parts.find((s) => s.page === part)!.id;
    }
    return { kind: level(byId.get(host.id)?.type ?? "")?.scene === "floorplan" ? "unit" : "villa", title: e.label, image, auto: true, slots, ...(location.length && { location }), ...(photos.length && { gallery: photos }) };
  };

  // Entities, and each item's outline or marker on the scene above it.
  const counts = new Map<string, number>(start ? [[start.id, others.length]] : []);
  const untraced = new Map<string, number>();
  project.entities = {};
  for (const e of d.entities) {
    const l = level(e.type);
    const shape = l?.shape;
    const host = sceneAbove(e);
    const own = entityUse.get(e.id);
    const keepDataOnEntity = !shape || !host;
    project.entities[e.id] = {
      type: e.type,
      label: e.label,
      ...(e.parent && { parent: e.parent }),
      ...(keepDataOnEntity && e.categories && { categories: e.categories }),
      ...(keepDataOnEntity && e.values && { values: e.values }),
      ...(own && Object.keys(own).length && { use: own }),
    };
    if (!host) continue;
    if (!shape) {
      // A view of its own that nothing on the scene above would open (a skyline under a location
      // map): a pin leads there. A floor is reached from the floor picker instead.
      const own = sceneOf.get(e.id);
      if (!own || own.floor !== undefined) continue;
      const n = counts.get(host.id) ?? 0;
      counts.set(host.id, n + 1);
      untraced.set(named(byId.get(host.id)!), (untraced.get(named(byId.get(host.id)!)) ?? 0) + 1);
      const [x, y] = square(n)[0];
      (host.markers ??= []).push({ id: e.id, label: e.label, point: [x + SQUARE / 2, y + SQUARE / 2], link: e.id });
      continue;
    }
    const n = counts.get(host.id) ?? 0;
    counts.set(host.id, n + 1);
    const where = named(byId.get(host.id)!);
    untraced.set(where, (untraced.get(where) ?? 0) + 1);
    const link = sceneOf.has(e.id) ? e.id : undefined;
    const label = l?.labelStyles?.find((x) => x === d.labels?.[e.type]);
    if (shape === "marker") {
      const [x, y] = square(n)[0];
      const marker: ContractMarker = { id: e.id, label: e.label, point: [x + SQUARE / 2, y + SQUARE / 2], ...(link && { link }) };
      const photo = sceneOf.get(e.id)?.image;
      if (label === "card") {
        // The photo card is a button to the item's own view, with its picture.
        if (photo) marker.callout = { image: photo };
      } else if (label === "label" || label === "badge" || label === "glyph" || label === "dot") marker.style = label;
      (host.markers ??= []).push(marker);
      continue;
    }
    // The card's media: the slots of its level that resolve for it.
    const page = pageOf(e, host);
    const ownScene = sceneOf.get(e.id);
    if (page && ownScene) ownScene.details = page;
    // What the item's own page shows isn't listed on its card too.
    const media: ContractMediaEntry[] = slotsOf(t)
      .filter((s) => s.level === e.type && !(page && ownScene && s.page) && resourceFor(d, e.id, s.id).resource)
      .map((s) => ({ use: s.id }));
    const hotspot: ContractHotspot = {
      id: e.id,
      label: e.label,
      ...(e.ref && { unitRef: e.ref }),
      points: square(n),
      entity: e.id,
      ...(e.categories && { categories: e.categories }),
      ...(e.values && { values: e.values }),
      ...(link && { link }),
      ...((label === "none" || label === "tag" || label === "callout") && { labelStyle: label }),
      ...((media.length > 0 || (page && !ownScene)) && { info: { title: e.label, ...(media.length && { media }), ...(page && !ownScene && { details: page }) } }),
    };
    (host.hotspots ??= []).push(hotspot);
    if (shape === "slot") notes.push(`${e.label}: an orbit slot; place it on the turning building in the editor`);
  }

  // Landmark icons: a pin each, named after its file.
  for (const e of d.entities) {
    const host = sceneOf.get(e.id);
    if (!host) continue;
    for (const f of filesFor(e, "landmark-icons").flatMap((x) => x.files)) {
      const words = f.name.replace(/\.[^.]+$/, "").replace(/[-_\s]+/g, " ").trim() || "Landmark";
      let id = `${e.id}-${slug(words)}`;
      for (let i = 2; taken.has(id); i++) id = `${e.id}-${slug(words)}-${i}`;
      taken.add(id);
      const n = counts.get(host.id) ?? 0;
      counts.set(host.id, n + 1);
      untraced.set(named(e), (untraced.get(named(e)) ?? 0) + 1);
      const [x, y] = square(n)[0];
      (host.markers ??= []).push({ id, label: words[0].toUpperCase() + words.slice(1), category: "landmark", icon: fileSrc(f), point: [x + SQUARE / 2, y + SQUARE / 2] });
      project.markerCategories = { landmark: { label: "Landmarks", color: "#0f172a", landmark: true } };
    }
  }

  // Each side shows the same items, to place where they are seen from there.
  for (const [id, sides] of sidesOf) {
    const main = sceneOf.get(id)!;
    for (const s of sides) {
      if (main.parent) s.parent = main.parent;
      if (main.details) s.details = structuredClone(main.details);
      if (main.hotspots) s.hotspots = structuredClone(main.hotspots);
      if (main.markers) s.markers = structuredClone(main.markers);
      const n = (s.hotspots?.length ?? 0) + (s.markers?.length ?? 0);
      if (n) notes.push(`${s.title}: the same ${n} item${n > 1 ? "s" : ""} to trace or place as seen from this side; delete the ones it doesn't show`);
    }
  }

  // How each scene shows what's on it: colour by the first coloured choice, filters on the data.
  for (const s of [...sceneOf.values(), ...[...sidesOf.values()].flat()]) {
    const childLevels = new Set((s.hotspots ?? []).map((h) => byId.get(h.id)?.type));
    const fields = t.levels.filter((l) => childLevels.has(l.type)).flatMap((l) => t.fields[l.type] ?? []);
    const colour = fields.find((f) => f.kind === "category" && f.options?.some((o) => o.color));
    if (colour) s.colorBy = colour.id;
    // Two levels on one scene (villas and units) can share a field: list it once.
    const idsOf = (kind: string) => [...new Set(fields.filter((f) => f.kind === kind).map((f) => f.id))];
    const categories = idsOf("category");
    const ranges = idsOf("value");
    if (s.hotspots?.length && t.features.includes("filters") && (categories.length > 1 || ranges.length)) s.filters = { ...(categories.length && { categories }), ...(ranges.length && { ranges }), ...(t.features.includes("search") && { search: true }) };
    if (s.hotspots?.length) s.showLabels = true;
  }
  // Scenes in hierarchy order (parents first), as the viewer lists them.
  project.scenes = d.entities.filter((e) => sceneOf.has(e.id)).flatMap((e) => [sceneOf.get(e.id)!, ...(sidesOf.get(e.id) ?? [])]);

  for (const [title, n] of untraced) notes.unshift(`${title}: ${n} item${n > 1 ? "s" : ""} to trace or place (in a row at the top left): click one, then draw it with Polygon or Wand, or Pin for a marker`);
  return { project, notes: [...new Set(notes)], errors };
}
