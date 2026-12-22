/**
 * A client's folder of images and PDFs onto a contract project's units.
 * Names that follow the standard (client-kit/FILES.md: `C1-401-plan.jpg`,
 * `2br-tour-kitchen.jpg`) say it all. Otherwise a file belongs to the units that name it in the spreadsheet; else to the
 * unit whose id, client reference or label is in its name (`MT-P7-020.pdf`,
 * `C1-401 plan.jpg`); else to every unit with the option it is named after
 * (`Type 3.jpg`, `1 Bedroom plan.png`). Files that fit nothing, or more than
 * one thing, are listed and left out. Pure: uploading is the dialog's job.
 */
import type { ContractMedia, ContractMediaEntry } from "@/contract/schema.ts";
import type { Project, Shape } from "./types";
import { keyOf, type SheetPlan, unitsOf } from "./unit-sheet";

export interface PickedFile {
  name: string;
  /** Inside the picked folder: folder names help tell plans from photos. */
  path: string;
}

export interface FileMatch {
  /** Position in the list given. */
  file: number;
  units: string[];
  /** How it was matched, for the preview. */
  by: "sheet" | "unit" | "type";
  type: ContractMedia["type"];
  label: string;
}

export interface FilesPlan {
  matches: FileMatch[];
  /** Paths of files that fit no unit, or more than one. */
  unmatched: string[];
  /** Named in the sheet but not in the folder. */
  missing: string[];
}

export const FILE_TYPES = /\.(png|jpe?g|webp|avif|gif|pdf|mp4|webm|glb)$/i;
/** Words a type's file may carry besides the type itself. */
const EXTRA = /^(\d{1,3}|copy|final|floor|plan|plans|floorplan|layout|photo|photos|image|render|interior|exterior|facade|façade|view|tour|vr|360|unit|villa|apartment|cutsheet|brochure)$/;

/** `<unit ID or type>-<kind>[-<number or room>]`: owner, kind, part. */
const STANDARD = /^(.+)-(plan|photo|tour|cutsheet|video|model)(?:-([a-z0-9-]+))?$/i;
const has = (text: string, words: string) => new RegExp(`(^|-)(${words})(-|$)`).test(text);

/** What a file is and what its button says. */
function kindOf(path: string, header = ""): Pick<FileMatch, "type" | "label"> {
  const text = keyOf(`${header} ${path.replace(/\.[^.]+$/, "")}`);
  if (/\.pdf$/i.test(path)) return { type: "pdf", label: has(text, "brochures?") ? "Brochure" : has(text, "plans?|floorplans?|layouts?") ? "Unit plan (PDF)" : "Cutsheet" };
  if (/\.(mp4|webm)$/i.test(path)) return { type: "video", label: "Video" };
  if (/\.glb$/i.test(path)) return { type: "model", label: "3D model" };
  if (has(text, "vr|360|tours?|panos?|panorama")) return { type: "tour", label: "Enter VR" };
  if (has(text, "plans?|floorplans?|layouts?")) return { type: "image", label: "Unit plan" };
  return { type: "image", label: "Photos" };
}

export function matchFiles(project: Project, files: PickedFile[], sheet?: SheetPlan["files"]): FilesPlan {
  const units = unitsOf(project).filter((u) => u.data);
  const plan: FilesPlan = { matches: [], unmatched: [], missing: [] };

  // Every name a unit goes by; one that two units share is no use.
  const byKey = new Map<string, string | null>();
  const add = (text: string, id: string) => {
    const k = keyOf(text);
    if (k.length >= 3) byKey.set(k, byKey.has(k) && byKey.get(k) !== id ? null : id);
  };
  units.forEach((u) => u.labels.forEach((l) => add(l, u.id)));
  units.forEach((u) => u.refs.forEach((r) => byKey.set(keyOf(r), u.id)));
  units.forEach((u) => byKey.set(keyOf(u.id), u.id));

  /** Each option's names → the units that have it. */
  const byOption = new Map<string, Set<string>[]>();
  for (const [id, c] of Object.entries(project.contract?.categories ?? {}))
    for (const o of c.options) {
      const with_ = new Set<string>();
      for (const scene of project.scenes) for (const s of scene.shapes) if (s.data?.categories?.[id] === o.value || s.category === `${id}:${o.value}`) with_.add(s.id);
      if (!with_.size) continue;
      for (const k of new Set([keyOf(o.value), keyOf(o.label), keyOf(`${c.label} ${o.label}`)])) if (k.length >= 3) byOption.set(k, [...(byOption.get(k) ?? []), with_]);
    }

  /** The longest known name found in `text` between separators. */
  const inside = <T>(text: string, names: Map<string, T>, rest: (left: string[]) => boolean): T[] => {
    const parts = text.split("-");
    for (let size = parts.length; size > 0; size--) {
      const found: T[] = [];
      for (let from = 0; from + size <= parts.length; from++) {
        const value = names.get(parts.slice(from, from + size).join("-"));
        if (value !== undefined && rest([...parts.slice(0, from), ...parts.slice(from + size)])) found.push(value);
      }
      if (found.length) return found;
    }
    return [];
  };

  const present = new Set(files.map((f) => f.name.toLowerCase()));
  files.forEach((f, file) => {
    if (f.name.startsWith(".") || f.path.includes("__MACOSX")) return;
    if (/(^|\/)project\//i.test(f.path)) return; // the project's own files, by the standard
    const named = sheet?.get(f.name.toLowerCase());
    if (!FILE_TYPES.test(f.name)) return void plan.unmatched.push(f.path);
    if (named) return void plan.matches.push({ file, units: named.units, by: "sheet", ...kindOf(f.path, named.header) });
    const std = STANDARD.exec(f.name.replace(/\.[^.]+$/, ""));
    if (std) {
      const [, owner, kind, part] = std;
      const what = kindOf(`${kind}.${f.name.split(".").at(-1)}`);
      // A tour's room is its button in the viewer: "Enter VR · Living room".
      if (what.type === "tour" && part && !/^\d+$/.test(part)) what.label = `Enter VR · ${part.charAt(0).toUpperCase()}${part.slice(1).replaceAll("-", " ")}`;
      const unit = byKey.get(keyOf(owner));
      const type = byOption.get(keyOf(owner));
      if (unit) return void plan.matches.push({ file, units: [unit], by: "unit", ...what });
      if (type?.length === 1) return void plan.matches.push({ file, units: [...type[0]], by: "type", ...what });
    }
    const text = keyOf(f.name.replace(/\.[^.]+$/, "").replace(/\s*\(\d+\)$/, ""));
    const unit = new Set(inside(text, byKey, () => true));
    if (unit.size) {
      const [id] = unit;
      if (unit.size === 1 && id) plan.matches.push({ file, units: [id], by: "unit", ...kindOf(f.path) });
      else plan.unmatched.push(f.path);
      return;
    }
    const options = inside(text, byOption, (left) => left.every((w) => EXTRA.test(w))).flat();
    if (options.length === 1) plan.matches.push({ file, units: [...options[0]], by: "type", ...kindOf(f.path) });
    else plan.unmatched.push(f.path);
  });
  plan.missing = [...(sheet?.keys() ?? [])].filter((n) => !present.has(n));
  return plan;
}

/** A media list with one more file: the same file isn't added twice, and a
 *  new plan or cutsheet takes the old one's place; photos add up. */
function withMedia(list: ContractMediaEntry[], m: FileMatch, src: string): ContractMediaEntry[] {
  if (list.some((x) => "src" in x && x.src === src)) return list;
  if (m.label === "Photos" || m.label === "Enter VR") {
    const n = list.filter((x) => "src" in x && x.type === m.type && x.label?.startsWith(m.label)).length;
    return [...list, { type: m.type, src, label: `${m.label} · ${n + 1}` }];
  }
  const at = list.findIndex((x) => "src" in x && x.type === m.type && x.label === m.label);
  const item: ContractMedia = { type: m.type, src, label: m.label };
  return at < 0 ? [...list, item] : list.map((x, i) => (i === at ? item : x));
}

/** The project with the matched files on their units' cards. `src` is where
 *  each was stored, by its position in the list. The first photo also becomes
 *  the card's picture when it has none. */
export function applyFiles(project: Project, matches: FileMatch[], src: Map<number, string>): Project {
  const byUnit = new Map<string, { m: FileMatch; src: string }[]>();
  for (const m of matches) {
    const at = src.get(m.file);
    if (at) for (const u of m.units) byUnit.set(u, [...(byUnit.get(u) ?? []), { m, src: at }]);
  }
  return {
    ...project,
    scenes: project.scenes.map((scene) => ({
      ...scene,
      shapes: scene.shapes.map((s): Shape => {
        const files = s.kind === "polygon" ? byUnit.get(s.id) : undefined;
        // An outline that only leads somewhere stays without a card.
        if (!files || (s.link && !(s.info || s.description || s.image || s.media))) return s;
        const media = files.reduce((list, f) => withMedia(list, f.m, f.src), s.media ?? []);
        const photo = files.find((f) => f.m.type === "image" && f.m.label === "Photos")?.src;
        return { ...s, media, ...(!s.image && photo && { image: photo }) };
      }),
    })),
  };
}
