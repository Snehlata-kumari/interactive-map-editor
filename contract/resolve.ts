/**
 * Stored → viewed: a project file as the viewer reads it. Slot placeholders
 * (`{ use: "plan" }`) in media lists become the items of the resource
 * assigned to that slot, `asset:<hash>` strings become the asset's path, and
 * `resources` / `use` / `assets` are consumed. `dataSource` is the server's
 * business and left out. A version-0 file comes out
 * unchanged.
 *
 * Which resource a slot gets, for a hotspot: its own `use`, then its
 * entity's, then each ancestor's, then the project's; the nearest level with
 * an answer wins. At one level a plain id answers for everything; in a rule
 * list the matching rule with the most `when` keys wins, and equally specific
 * matches naming different resources are a conflict (validate.ts reports it).
 * `when` is matched against the unit's data: its entity chain's categories /
 * values, nearest first, then the hotspot's own on top.
 *
 * Types only from schema.ts: this file pulls no zod into the browser.
 */
import type {
  ContractEntity,
  ContractHotspot,
  ContractMedia,
  ContractMediaEntry,
  ContractProject,
  ContractResourceUse,
  ResolvedProject,
} from "./schema.ts";

export interface UnitData {
  categories: Record<string, string>;
  values: Record<string, number>;
}

/** What a slot resolved to: a resource id, nothing, or a tie between rules. */
export type Pick = { resource: string; conflict?: undefined } | { resource?: undefined; conflict?: string[] };

/** Something that can assign resources and show media: a hotspot, a marker
 *  or a scene (the last two only inherit the project's `use`). */
export interface Owner {
  use?: ContractResourceUse;
  entity?: string;
  categories?: Record<string, string>;
  values?: Record<string, number>;
}

export const isSlot = (m: ContractMediaEntry): m is { use: string } => "use" in m;

/** The entity and its ancestors, nearest first (stops at a missing parent or a loop). */
export function lineage(entities: Record<string, ContractEntity>, id: string | undefined): ContractEntity[] {
  const chain: ContractEntity[] = [];
  for (let at = id; at && entities[at] && !chain.includes(entities[at]); at = entities[at].parent) chain.push(entities[at]);
  return chain;
}

/** The data `when` rules match: entity chain (farthest first, nearest on top), then the owner's own. */
export function unitData(p: ContractProject, owner: Owner): UnitData {
  const data: UnitData = { categories: {}, values: {} };
  for (const x of [...lineage(p.entities ?? {}, owner.entity).reverse(), owner]) {
    Object.assign(data.categories, x.categories);
    Object.assign(data.values, x.values);
  }
  return data;
}

/** One level's answer for a slot. */
function pickAt(use: ContractResourceUse | undefined, slot: string, data: UnitData): Pick | undefined {
  const choice = use?.[slot];
  if (choice === undefined) return undefined;
  if (typeof choice === "string") return { resource: choice };
  let best = -1;
  let found: string[] = [];
  for (const rule of choice) {
    const when = Object.entries(rule.when ?? {});
    if (!when.every(([k, v]) => (typeof v === "number" ? data.values[k] === v : data.categories[k] === v))) continue;
    if (when.length > best) [best, found] = [when.length, [rule.resource]];
    else if (when.length === best && !found.includes(rule.resource)) found.push(rule.resource);
  }
  if (!found.length) return undefined;
  return found.length === 1 ? { resource: found[0] } : { conflict: found };
}

/** The resource for `slot` on `owner` (see the top of this file). */
export function pickResource(p: ContractProject, owner: Owner, slot: string, data = unitData(p, owner)): Pick {
  const levels = [owner.use, ...lineage(p.entities ?? {}, owner.entity).map((e) => e.use), p.use];
  for (const use of levels) {
    const pick = pickAt(use, slot, data);
    if (pick) return pick;
  }
  return {};
}

/** A media list with its slots expanded; an unresolved slot is left out. */
export function expandMedia(p: ContractProject, owner: Owner, list: ContractMediaEntry[]): ContractMedia[] {
  if (!list.some(isSlot)) return list as ContractMedia[];
  const data = unitData(p, owner);
  return list.flatMap((m) => {
    if (!isSlot(m)) return [m];
    const pick = pickResource(p, owner, m.use, data);
    return (pick.resource && p.resources?.[pick.resource]?.items) || [];
  });
}

/** Every string `asset:<hash>` replaced by the asset's path (others untouched). */
function withAssetPaths<T>(node: T, assets: NonNullable<ContractProject["assets"]>): T {
  if (typeof node === "string")
    return (node.startsWith("asset:") ? (assets[node.slice(6)]?.path ?? node) : node) as T;
  if (Array.isArray(node)) return node.map((x: unknown) => withAssetPaths(x, assets)) as T;
  if (node && typeof node === "object")
    return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, withAssetPaths(v, assets)])) as T;
  return node;
}

type RScene = ResolvedProject["scenes"][number];
type RHotspot = NonNullable<RScene["hotspots"]>[number];
type RMarker = NonNullable<RScene["markers"]>[number];
type RInfo = NonNullable<RHotspot["info"]>;
type RDetails = NonNullable<RInfo["details"]>;
type Info = NonNullable<ContractHotspot["info"]>;
type Details = NonNullable<Info["details"]>;

/** The outline that opens a scene, or another side of it (the first): whose shared media its page shows. */
export function openerOf(p: ContractProject, sceneId: string): ContractHotspot | undefined {
  const sides = p.scenes.find((s) => s.id === sceneId)?.angles?.map((a) => a.scene) ?? [];
  const all = p.scenes.flatMap((s) => s.hotspots ?? []);
  return all.find((h) => h.link === sceneId) ?? all.find((h) => h.link && sides.includes(h.link));
}

function resolveDetails(p: ContractProject, owner: Owner, { tour, slots, ...rest }: Details): RDetails {
  const out: RDetails = tour ? { ...rest, tour: expandMedia(p, owner, tour) } : rest;
  for (const [part, slot] of Object.entries(slots ?? {}) as [keyof NonNullable<typeof slots>, string][]) {
    const pick = pickResource(p, owner, slot);
    const items = (pick.resource && p.resources?.[pick.resource]?.items) || [];
    const images = items.filter((m) => m.type === "image").map((m) => m.src);
    if (part === "tour") {
      const rooms = items.filter((m) => m.type === "tour");
      if (rooms.length) out.tour = rooms;
    } else if (part === "interior" || part === "gallery") {
      if (images.length) out[part] = images;
    } else if (part === "cutsheet") {
      const pdf = items.find((m) => m.type === "pdf");
      if (pdf) out.cutsheet = pdf.src;
    } else if (images.length) out[part] = images[0];
  }
  return out;
}

/** A unit's place on the floor plan it is drawn on (a page with `auto`). */
function placeOnFloor(details: RDetails, scene: { image: string; size?: [number, number] }, points: RHotspot["points"]): RDetails {
  if (!details.auto || details.kind !== "unit" || details.onFloor || !points || !scene.size) return details;
  return { ...details, onFloor: { image: scene.image, size: scene.size, outline: points } };
}

function resolveInfo(p: ContractProject, owner: Owner, { details, media, ...rest }: Info): RInfo {
  const out: RInfo = rest;
  if (details) out.details = resolveDetails(p, owner, details);
  if (media) out.media = expandMedia(p, owner, media);
  return out;
}

/** A copy of `o` without `keys` (the ones resolution consumes). */
function without<T extends object, K extends keyof T>(o: T, ...keys: K[]): Omit<T, K> {
  const out = { ...o };
  for (const k of keys) delete out[k];
  return out;
}

/** The project as the viewer reads it (see the top of this file). Key order
 *  inside rewritten objects may differ from the file's. */
export function resolveProject(p: ContractProject): ResolvedProject {
  const { assets, entities, scenes, ...rest } = without(p, "resources", "use", "dataSource");
  const out: ResolvedProject = {
    ...rest,
    scenes: scenes.map(({ details, hotspots, markers, ...s }): RScene => {
      const scene: RScene = s;
      if (details) scene.details = resolveDetails(p, details.slots ? (openerOf(p, s.id) ?? {}) : {}, details);
      if (hotspots)
        scene.hotspots = hotspots.map(({ info, ...h }): RHotspot => {
          const hotspot: RHotspot = without(h, "use");
          if (info) hotspot.info = resolveInfo(p, h, info);
          if (hotspot.info?.details) hotspot.info.details = placeOnFloor(hotspot.info.details, s, h.points);
          return hotspot;
        });
      if (markers) scene.markers = markers.map(({ info, ...m }): RMarker => (info ? { ...m, info: resolveInfo(p, {}, info) } : m));
      return scene;
    }),
  };
  if (entities) out.entities = Object.fromEntries(Object.entries(entities).map(([id, e]) => [id, without(e, "use")]));
  return assets ? withAssetPaths(out, assets) : out;
}
