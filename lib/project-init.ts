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
 *   on its parent's scene (the level's `shape`) carrying its data and a link
 *   to its own scene. Shapes are not traced yet: hotspots start as small
 *   labelled squares in a row, markers as points, to be redrawn in the editor.
 * - Shared media become `resources` and `use`; project rules naming media of
 *   one building move onto that building (the contract allows project rules
 *   only for project media; the result is the same). A unit's card lists the
 *   slots that resolve for it.
 * - Files: every path goes through `fileSrc` (the caller copies the draft's
 *   uploads into the project's own folder and says where each went).
 *
 * Pure: the route (app/api/drafts/[id]/create) copies files, validates the
 * result with the contract and writes it.
 */
import { CONTRACT_VERSION } from "@/contract/version.ts";
import type { ContractHotspot, ContractMedia, ContractMediaEntry, ContractProject, ContractResourceRule, ContractScene } from "@/contract/schema.ts";
import { resourceFor, SCENE_USES, slotsOf, type Draft, type DraftEntity, type DraftFile } from "./draft";
import type { ContractTemplate } from "./templates/manifest";

type Field = ContractTemplate["fields"][string][number];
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
  for (const e of d.entities) {
    const views = viewFiles(e);
    if (!views.length) continue;
    const image = views.find((v) => v.a.use === "scene-image");
    const video = views.find((v) => v.a.use === "scene-video");
    const orbit = views.find((v) => v.a.use === "orbit-video");
    const scene: ContractScene = { id: e.id, title: e.label, image: image ? fileSrc(image.f) : "" };
    if (image?.f.width && image.f.height) scene.size = [image.f.width, image.f.height];
    if (video) scene.video = fileSrc(video.f);
    if (orbit) notes.push(`${e.label}: set up its turning video in the editor (Orbit tool); the file is in the project's folder`);
    if (!image && video) notes.push(`${e.label}: add a still of the video as the scene image in the editor, to trace on`);
    const more = views.filter((v) => v.a.use === "scene-image").slice(1);
    if (more.length) notes.push(`${e.label}: ${more.length} more view${more.length > 1 ? "s" : ""} uploaded; the first is the scene, the rest are in the project's folder`);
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
    if (!shape || !host) continue;
    const n = counts.get(host.id) ?? 0;
    counts.set(host.id, n + 1);
    untraced.set(host.title, (untraced.get(host.title) ?? 0) + 1);
    const link = sceneOf.has(e.id) ? e.id : undefined;
    if (shape === "marker") {
      const [x, y] = square(n)[0];
      const marker: ContractMarker = { id: e.id, label: e.label, point: [x + SQUARE / 2, y + SQUARE / 2], ...(link && { link }) };
      (host.markers ??= []).push(marker);
      continue;
    }
    // The card's media: the slots of its level that resolve for it.
    const media: ContractMediaEntry[] = slotsOf(t)
      .filter((s) => s.level === e.type && resourceFor(d, e.id, s.id).resource)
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
      ...(media.length && { info: { title: e.label, media } }),
    };
    (host.hotspots ??= []).push(hotspot);
    if (shape === "slot") notes.push(`${e.label}: an orbit slot; place it on the turning building in the editor`);
  }

  // How each scene shows what's on it: colour by the first coloured choice, filters on the data.
  for (const s of sceneOf.values()) {
    const childLevels = new Set((s.hotspots ?? []).map((h) => byId.get(h.id)?.type));
    const fields = t.levels.filter((l) => childLevels.has(l.type)).flatMap((l) => t.fields[l.type] ?? []);
    const colour = fields.find((f) => f.kind === "category" && f.options?.some((o) => o.color));
    if (colour) s.colorBy = colour.id;
    const categories = fields.filter((f) => f.kind === "category").map((f) => f.id);
    const ranges = fields.filter((f) => f.kind === "value").map((f) => f.id);
    if (s.hotspots?.length && (categories.length > 1 || ranges.length)) s.filters = { ...(categories.length && { categories }), ...(ranges.length && { ranges }), search: true };
    if (s.hotspots?.length) s.showLabels = true;
  }
  // Scenes in hierarchy order (parents first), as the viewer lists them.
  project.scenes = d.entities.filter((e) => sceneOf.has(e.id)).map((e) => sceneOf.get(e.id)!);

  for (const [title, n] of untraced) notes.unshift(`${title}: ${n} item${n > 1 ? "s" : ""} to trace or place (put in a row at the top left)`);
  return { project, notes: [...new Set(notes)], errors };
}
