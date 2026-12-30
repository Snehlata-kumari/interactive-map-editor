/**
 * The whole data model. A project is a tree of scenes; each scene is one image
 * with shapes drawn over it. Everything the viewer shows comes from
 * data/project.json, which the editor (/editor) reads and writes.
 */

/** [x, y] as a PERCENTAGE (0–100) of the scene image's width / height — never
 *  pixels. That's what keeps shapes glued to the image at any screen size or
 *  zoom: the overlay is an <svg viewBox="0 0 100 100"> stretched over the image. */
export type Point = [number, number];

import type { ContractMarkerCategory, ContractMediaEntry, ContractProject, ContractResourceUse, ContractRoute, ContractRouteSettings } from "@/contract/schema.ts";

/**
 * - polygon: a clickable area (plot, building, room…)
 * - line:    an open polyline (road, path, boundary that isn't clickable)
 * - pin:     a single point with an icon/label (landmark, amenity)
 */
export type ShapeKind = "polygon" | "line" | "pin";

export interface Shape {
  /** Unique within the scene, e.g. "A-012". Also what live data is matched on. */
  id: string;
  /** Shown in tooltips and the details card; also the accessible name. */
  label: string;
  kind: ShapeKind;
  points: Point[];
  /** Category id (see Project.categories) — gives the colour + legend entry. */
  category?: string;
  /** Overrides the category colour. Any CSS colour. */
  color?: string;
  /** Scene id to zoom into when clicked. */
  link?: string;
  /** Free text for the details card. */
  description?: string;
  /** Key/value rows for the details card ("Area" -> "450 m²"). */
  info?: Record<string, string>;
  /** Image for the details card (path under /public or absolute URL). */
  image?: string;
  /** Contract projects: the card's plans, photos, PDFs, tours (info.media). */
  media?: ContractMediaEntry[];
  /** Pins: an icon drawn at the spot instead of the label pill (path under
   *  /public or absolute URL). Default: the category's icon. */
  icon?: string;
  /** External link (brochure PDF, booking page…) shown on the details card. */
  url?: string;
  /** Hide from the viewer without deleting it (still shown in the editor). */
  hidden?: boolean;
  /** Can't be moved, reshaped or deleted in the editor until unlocked. */
  locked?: boolean;
  /** Orbit scenes: the unit's place on the turning building (a floor between
   *  two angles round it). Drawn there on every frame, so `points` are only
   *  its outline on the first frame it shows. */
  slot?: OrbitSlot;
  /** Orbit scenes without a measured building: the outline drawn on some
   *  frames (keys, by frame). Frames between two keys move smoothly from one
   *  to the other when both have the same number of points; a key without
   *  points hides the shape from that frame on (lib/orbit-shapes.ts). Then
   *  `points` is a copy of its first outline, for still images and lists. */
  keys?: ShapeKey[];
  /** Look of this one shape — overrides scene / category / project styles. */
  style?: PlotStyle;
  /** Projects in the POC site's format (the project contract) only: this
   *  outline's unit data and shared-media choices, as in the file. Edited in
   *  the Unit data panel, by the project's template (lib/contract-adapter.ts). */
  data?: ShapeData;
  /** Its label on the POC site. Areas: none, tag, callout; pins: label, badge, glyph, dot, or "card"
   *  (`callout`, for a pin that opens a scene). "default": as the scene's / group's.
   *  Absent: not known here, so what its file says stays. */
  labelStyle?: "default" | "none" | "tag" | "callout" | NonNullable<ContractMarkerCategory["style"]> | "card";
  /** Pins with labelStyle "card": the photo (default: the picture of the scene it opens), a second line, the button's words. */
  callout?: { image?: string; subtitle?: string; cta?: string };
  /** Lines: the way from one place of the scene to another (shape ids), shown
   *  to visitors who pick `to`. Its ends stay on them (lib/routes.ts). */
  route?: ShapeRoute;
}

export interface ShapeRoute {
  from: string;
  to: string;
  mode?: ContractRoute["mode"];
  /** Kilometres. */
  distance?: number;
  minutes?: number;
}

/** A contract hotspot's own data: category options and numbers by id (as the
 *  template's fields name them), the entity it shows, its resource overrides. */
export interface ShapeData {
  categories?: Record<string, string>;
  values?: Record<string, number>;
  entity?: string;
  use?: ContractResourceUse;
  /** The client's own reference of this unit (its API's / sheet's id). */
  unitRef?: string;
}

/** A contract project's parts the editor edits as data, not drawings: its
 *  template, the definitions of its categories and values, entities, shared
 *  media (resources) and the project-wide choice of them (`use`). Its API
 *  settings (`dataSource`, the Connect API screen) and layout (`ui`). */
export type ContractPart = Partial<Pick<ContractProject, "dataSource" | "ui" | "template" | "categories" | "values" | "entities" | "resources" | "use">>;

/**
 * How plots are drawn in the viewer. Every field is optional; set it on the
 * project (all plots), a scene, a category, or a single shape — the most
 * specific one wins: shape > category > scene > project > built-in default.
 * Edit it in data/project.json or with the editor's File → Edit JSON.
 */
export interface PlotStyle {
  /** Fill colour. Default: the category colour (or `color`). */
  fill?: string;
  /** 0–1. 0 = outline only. */
  fillOpacity?: number;
  /** Fill opacity while hovered / focused. */
  hoverFillOpacity?: number;
  /** Fill colour while hovered / focused. Default: same as `fill`. */
  hoverFill?: string;
  /** Outline colour while hovered / focused. Default: same as `stroke`. */
  hoverStroke?: string;
  /** Outline width while hovered / focused (screen px). Default: `strokeWidth`. */
  hoverStrokeWidth?: number;
  /** Outline colour. Default: same as fill. */
  stroke?: string;
  /** Outline / line width in screen pixels. 0 = none. */
  strokeWidth?: number;
  /** true = `strokeWidth` is the width at the starting (whole-image) view and
   *  grows / shrinks as visitors zoom in / out, like a real road. Default
   *  false: the same width at every zoom. */
  scaleWithZoom?: boolean;
  strokeOpacity?: number;
  /** Dashed outline, SVG syntax: "6 4" = 6px dash, 4px gap. "" = solid. */
  dash?: string;
  /** "hover" = tooltip only · "always" = label drawn on the map too · "none" = no label/tooltip */
  label?: "hover" | "always" | "none";
  labelColor?: string;
  /** Label font size in screen pixels. */
  labelSize?: number;
  /** Pin icon size in screen pixels. */
  iconSize?: number;
  /** false = not drawn and not clickable. */
  visible?: boolean;
}

/** Maps percent-of-image on the PLOTTING image to percent-of-image on the
 *  scene (development) image:  X = a·x + b·y + c,  Y = d·x + e·y + f.
 *  [1,0,0,0,1,0] = identical framing. */
export type Affine = [number, number, number, number, number, number];

/** A matching spot: where it is on the reference image (`from`, its percent)
 *  and where the same spot is on the scene image (`to`, its percent). */
export interface MatchPoint {
  from: Point;
  to: Point;
}

/**
 * How the reference image is fitted onto the scene image:
 * - affine      — move / scale / stretch / rotate (straight lines stay
 *                 straight, parallel stays parallel). Default.
 * - perspective — also corrects a different camera angle (needs 4+ points).
 * - mesh        — flexible: bends locally so every matching point lands
 *                 exactly (needs 3+ points; more points = better fit).
 */
export type WarpKind = "affine" | "perspective" | "mesh";

/**
 * The reference image: the same area with the plots marked (CAD export,
 * masterplan PDF render, a render with lines drawn on it…). It doesn't have to
 * be the same picture, size, crop or angle — it is placed on top of the scene
 * image (`transform`, optionally refined by `points`/`warp`). Editor only:
 * visitors never see it.
 */
export interface TraceImage {
  image: string;
  width: number;
  height: number;
  /** Overall placement: reference% -> scene%. Always set (move / scale / rotate). */
  transform: Affine;
  /** How `points` refine the placement. Default "affine". */
  warp?: WarpKind;
  /** Matching points (saved, so the alignment can be adjusted later). */
  points?: MatchPoint[];
  /** 0–1: how strongly the reference shows in the Overlay view. */
  opacity?: number;
  /** Placement locked — no handles, so it can't be moved by accident. */
  locked?: boolean;
  /** The user has placed it (even exactly on top, which equals the default transform). */
  placed?: boolean;
}

export interface Scene {
  /** URL slug: the scene is served at /scene/<id>. */
  id: string;
  title: string;
  /** Path under /public (e.g. "/scenes/site-plan.webp") or an absolute URL. */
  image: string;
  /** Natural pixel size of the image — needed to keep its aspect ratio. */
  width: number;
  height: number;
  /** Metres across the whole image, set from a line of known length: routes
   *  get a suggested distance and time from it (editor only). */
  widthMetres?: number;
  /** Optional looping video played over the image (muted, from a fixed
   *  camera, e.g. a façade clip). `image` should be its first frame: shapes
   *  are traced on it and it shows while the video loads. Path under /public,
   *  absolute URL, or `local:` in the hosted editor. */
  video?: string;
  /** A drone orbit round a building: visitors turn it by dragging, and shapes
   *  with a `slot` are placed on the building in every frame (lib/orbit.mjs).
   *  `image` is the video's first frame. */
  orbit?: Orbit;
  shapes: Shape[];
  /** Optional plotting image to detect / trace plots from (editor only). */
  trace?: TraceImage;
  /** Look of every plot in this scene. */
  style?: PlotStyle;
  /** Contract projects: the category its outlines are coloured by. */
  colorBy?: string;
  /** Contract projects: the filters visitors get here, by category / value id. */
  filters?: { categories?: string[]; ranges?: string[]; search?: boolean };
  /** How it looks on the POC site (lib/scene-look.ts). Absent: not known here, so what its file says stays. */
  look?: import("./scene-look").SceneLook;
  /** Clips visitors can play over it on the POC site (day, night, drone): a strip of cards.
   *  Absent: not known here, so what its file says stays; empty: none. */
  films?: ContractProject["scenes"][number]["films"];
  /** The scenes showing the same place from its sides, this one included ("Change View" on the POC site).
   *  Absent: not known here; empty: none (lib/scene-sides.ts). */
  angles?: ContractProject["scenes"][number]["angles"];
}

export interface Category {
  id: string;
  label: string;
  color: string;
  /** Icon for this category's pins (e.g. one per amenity type). A pin's own
   *  `icon` wins over it. */
  icon?: string;
  /** How its pins look on the POC site, and the icon disc's size (px). */
  pinStyle?: ContractMarkerCategory["style"];
  pinSize?: number;
  /** Its pins ripple. Unset: names and dots do, icons only where the pin opens a scene. */
  pinPulse?: boolean;
  /** Look of every plot in this category (e.g. Sold = grey, dashed). */
  style?: PlotStyle;
}

export interface Project {
  title: string;
  /** Scene shown at "/". */
  startScene: string;
  categories: Category[];
  scenes: Scene[];
  /** Look of every plot in the project. */
  style?: PlotStyle;
  /** Plot details by hotspot ID (= shape id) — the local copy of what is
   *  published to Contentful (lib/plot-details.ts). The viewer shows
   *  Contentful's when it is set up, these otherwise. */
  details?: Record<string, import("./plot-details").UnitDetails>;
  /** Projects in the POC site's format only (absent for the editor's own):
   *  their template, data definitions and shared media (lib/contract-adapter.ts). */
  contract?: ContractPart;
  /** Hosted editor: the full project in the POC site's format this one came
   *  from, kept apart in the browser (lib/browser-store.ts `baseOf`): it holds
   *  what the editor doesn't show (brand, gallery, card titles…). */
  baseId?: string;
  /** The editor's own projects: the viewer's layout on the POC site (contract projects: `contract.ui`). */
  ui?: ContractPart["ui"];
  /** How routes between places show: time, distance, colour (contract/routes.ts). */
  routes?: ContractRouteSettings;
}

/** A floor of an orbit scene's building between two plan angles (degrees
 *  round it); on a "faces" tower, between two places across its faces (0–100
 *  the first face, 100–200 the second, …). */
export interface OrbitSlot {
  /** 1 = the lowest floor of the model. */
  floor: number;
  from: number;
  to: number;
}

/** A shape's outline on one frame of an orbit scene; no `points` = hidden
 *  from this frame until the next key. */
export interface ShapeKey {
  frame: number;
  points?: Point[];
}

/** Same format as the POC site's orbit scenes (interactive-map-platform). */
export interface Orbit {
  video: string;
  /** Frames in the video (with no `tower`: the steps it turns in, set in the editor). */
  frames: number;
  /** The building as filmed (lib/orbit.mjs), a stack of `floors` floors
   *  thinning downwards by `spacing`, measured at key frames (percent).
   *  Oval (default): plan `ratio` (depth / width), the camera's angle round it
   *  at frame f = turn[0] + turn[1] × f (degrees), and per key the top and
   *  bottom slab and [y, left, right] edges. "faces" (a boxy building): per
   *  key the `corners` [x, top, bottom] of its faces, left to right. Measured
   *  on the video's frames, not in the editor. Only units with a `slot` use
   *  it; without it, shapes are drawn frame by frame in the editor (`keys`). */
  tower?: {
    shape?: "oval" | "faces";
    floors: number;
    ratio?: number;
    turn?: [number, number];
    spacing: number;
    keys: {
      frame: number;
      top?: number;
      bottom?: number;
      edges?: [number, number, number][];
      corners?: [number, number, number][];
    }[];
    /** Oval: how floors curve on screen, measured per frame. */
    bends?: { frame: number; at: [number, number, number][] }[];
  };
}
