/**
 * The project contract: the JSON shared by the editor, the POC site and later
 * the backend. Version 1 = the format in lib/schema.ts (version 0, files
 * without `schemaVersion`) plus optional, additive fields: `schemaVersion`,
 * `template`, `revision`, `entities`, `resources`, `use`, `assets`, `editor`,
 * on a hotspot `entity` and `use`, and `{ use: slot }` media placeholders.
 * Version 1.1 adds `ui` (layout), 1.2 `dataSource` and `unitRef` (live units
 * from the client's API), 1.3 `dataSource.units.link`, 1.5 `routes` and pin looks. Every version-0 file is a valid version-1 file.
 *
 * Plain TypeScript + Zod, no app imports: this folder is copied as-is into
 * the editor repo (see README.md), so keep it self-contained.
 * lib/schema.ts stays the documented type the viewer uses (= ResolvedProject);
 * lib/contract-compat.ts fails type-check if the two drift apart.
 */
import { z } from "zod";

/** [x, y] in percent (0–100) of the scene image; range checked in validate.ts. */
export const Point = z.tuple([z.number(), z.number()]);
const Size = z.tuple([z.number().positive(), z.number().positive()]);
const LabelValue = z.strictObject({ label: z.string(), value: z.string() });
const Id = z.string().min(1);
/** kebab-case: template ids, entity types, resource kinds and slots. */
const Kebab = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "use lower-case words joined by hyphens");
const SemVer = z.string().regex(/^\d+\.\d+\.\d+$/, "use MAJOR.MINOR.PATCH, e.g. 1.0.0");

// ── Version 0: today's format (lib/schema.ts) ──────────────────────────────

export const TourLink = z.strictObject({ to: z.string(), yaw: z.number(), pitch: z.number().optional() });

export const Media = z.strictObject({
  type: z.enum(["image", "video", "tour", "pdf", "model"]),
  /** A path, a URL, or `asset:<id>` (an entry of the project's `assets`). */
  src: z.string().min(1),
  label: z.string().optional(),
  poster: z.string().optional(),
  start: z.boolean().optional(),
  yaw: z.number().optional(),
  links: z.array(TourLink).optional(),
});

/** v1: a placeholder in a media list for the resource assigned to `slot`
 *  (plan, tour…); expanded in place by resolveProject (resolve.ts). */
export const MediaSlot = z.strictObject({ use: Kebab });

/** A media list entry: an item, or (v1) a slot placeholder. */
export const MediaEntry = z.union([Media, MediaSlot]);

export const VillaDetails = z.strictObject({
  kind: z.enum(["villa", "unit"]).optional(),
  /** 1.2: the client's own reference of the unit this page describes. */
  unitRef: Id.optional(),
  title: z.string(),
  subtitle: z.array(z.string()).optional(),
  status: z.string().optional(),
  image: z.string(),
  stats: z.array(z.strictObject({ label: z.string(), value: z.number(), unit: z.string().optional() })).optional(),
  specs: z.array(LabelValue).optional(),
  location: z.array(LabelValue).optional(),
  plan: z.string().optional(),
  planScene: z.string().optional(),
  cutsheet: z.string().optional(),
  tour: z.array(MediaEntry).optional(),
  onFloor: z.strictObject({ image: z.string(), size: Size, outline: z.array(Point) }).optional(),
  interior: z.array(z.string()).optional(),
  gallery: z.array(z.string()).optional(),
  /** 1.8: parts filled from shared media: the slot each one takes. A slot with
   *  nothing in it leaves the part as saved (or out). On a scene's page the
   *  slots are those of the outline that opens the scene. */
  slots: z.strictObject({ image: z.string(), plan: z.string(), cutsheet: z.string(), interior: z.string(), gallery: z.string(), tour: z.string() }).partial().optional(),
  /** 1.8: the name, stats and specs left out are the outline's own (its label, values and
   *  categories), and a unit shows where it is on its floor plan. */
  auto: z.boolean().optional(),
  demo: z.boolean().optional(),
});

export const Info = z.strictObject({
  title: z.string().optional(),
  subtitle: z.string().optional(),
  tag: z.string().optional(),
  details: VillaDetails.optional(),
  image: z.string().optional(),
  description: z.string().optional(),
  rows: z.array(LabelValue).optional(),
  cta: z.strictObject({ label: z.string(), href: z.string() }).optional(),
  media: z.array(MediaEntry).optional(),
  gallery: z.array(z.string()).optional(),
  amenities: z.array(z.string()).optional(),
});

export const OrbitSlot = z.strictObject({ floor: z.number(), from: z.number(), to: z.number() });

const Triple = z.tuple([z.number(), z.number(), z.number()]);
export const Orbit = z.strictObject({
  video: z.string(),
  frames: z.number().int().positive(),
  tower: z
    .strictObject({
      shape: z.enum(["oval", "faces"]).optional(),
      floors: z.number().int().positive(),
      ratio: z.number().optional(),
      turn: z.tuple([z.number(), z.number()]).optional(),
      spacing: z.number(),
      keys: z.array(
        z.strictObject({
          frame: z.number(),
          top: z.number().optional(),
          bottom: z.number().optional(),
          edges: z.array(Triple).optional(),
          corners: z.array(z.union([Triple, z.tuple([z.number(), z.number(), z.number(), z.number()])])).optional(),
          spacing: z.union([z.number(), z.array(z.number())]).optional(),
          lines: z.array(z.array(z.number())).optional(),
          bows: z.array(z.array(z.number())).optional(),
        }),
      ),
      bends: z.array(z.strictObject({ frame: z.number(), at: z.array(Triple) })).optional(),
    })
    .optional(),
});

/** One way to pick a resource: applies to what matches `when` (category id
 *  → option value, or value id → number, all must match). No `when` = all. */
export const ResourceRule = z.strictObject({
  when: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
  resource: Id,
});

/** Resource assignments by slot: a resource id, or rules picking one by the
 *  unit's data (the rule with the most matching `when` keys wins). Resolved
 *  hotspot → its entity → the entity's ancestors → project; the nearest
 *  answer wins (resolve.ts). */
export const ResourceUse = z.record(Kebab, z.union([Id, z.array(ResourceRule).min(1)]));

const ShapeStyle = z.enum(["fill", "outline", "hidden", "invisible"]);

const Hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "use a #rrggbb colour");

export const Hotspot = z.strictObject({
  id: Id,
  points: z.array(Point),
  slot: OrbitSlot.optional(),
  label: z.string().optional(),
  link: z.string().optional(),
  href: z.string().optional(),
  style: ShapeStyle.optional(),
  categories: z.record(z.string(), z.string()).optional(),
  values: z.record(z.string(), z.number()).optional(),
  info: Info.optional(),
  /** 1.2: the client's own reference of this unit, as its API sends it
   *  (`dataSource.units.matchBy`). Several outlines may show one unit. */
  unitRef: Id.optional(),
  /** v1: the entity (unit, building…) this outline shows. Several hotspots
   *  (a unit on the orbit and on its floor plan) may show one entity. */
  entity: Id.optional(),
  /** v1: this hotspot's own resource assignments (override inherited ones). */
  use: ResourceUse.optional(),
  /** 1.6: its own colour, instead of its category's. */
  color: Hex.optional(),
  /** 1.7: its name on the map, instead of the scene's `showLabels` / `labelStyle`. */
  labelStyle: z.enum(["none", "tag", "callout"]).optional(),
});

export const Marker = z.strictObject({
  id: Id,
  point: Point,
  label: z.string(),
  icon: z.string().optional(),
  category: z.string().optional(),
  /** 1.6: its own colour, instead of its category's. */
  color: Hex.optional(),
  /** 1.7: how this pin looks, instead of its category's `style`. */
  style: z.enum(["label", "badge", "glyph", "dot"]).optional(),
  link: z.string().optional(),
  info: Info.optional(),
  callout: z.strictObject({ image: z.string(), subtitle: z.string().optional(), cta: z.string().optional() }).optional(),
});

/** 1.5: the way from one place on the scene to another (marker or hotspot
 *  ids), shown when a visitor picks `to`. Several may join the same two
 *  places (by car, on foot). */
export const Route = z.strictObject({
  id: Id,
  from: Id,
  to: Id,
  /** The points it passes between the two places. None: a plain arc. */
  via: z.array(Point).optional(),
  mode: z.enum(["drive", "walk", "cycle", "transit"]).optional(),
  /** Kilometres. */
  distance: z.number().nonnegative().optional(),
  minutes: z.number().nonnegative().optional(),
  /** Instead of the project's route colour. */
  color: Hex.optional(),
});

/** 1.5: how routes look and what they say (defaults: routes.ts). */
export const RouteSettings = z.strictObject({
  visible: z.boolean().optional(),
  showDistance: z.boolean().optional(),
  showTime: z.boolean().optional(),
  unit: z.enum(["km", "mi"]).optional(),
  color: Hex.optional(),
  /** Screen pixels. */
  width: z.number().min(1).max(16).optional(),
  dashed: z.boolean().optional(),
  /** The line draws itself when it appears. */
  animate: z.boolean().optional(),
});

export const SceneFilm = z.strictObject({
  id: Id,
  label: z.string(),
  video: z.string(),
  poster: z.string().optional(),
  icon: z.enum(["drone", "night", "film"]).optional(),
});

export const Scene = z.strictObject({
  id: Id,
  parent: z.string().optional(),
  title: z.string(),
  image: z.string(),
  fit: z.enum(["cover", "contain"]).optional(),
  size: Size.optional(),
  hotspotStyle: ShapeStyle.optional(),
  focus: Point.optional(),
  flip: z.boolean().optional(),
  hotspotColor: z.string().optional(),
  hotspotRings: z.boolean().optional(),
  hotspotOpacity: z.strictObject({ rest: z.number(), lit: z.number(), stroke: z.number().optional() }).optional(),
  hotspotBlink: z.boolean().optional(),
  palette: z.record(z.string(), z.record(z.string(), z.string())).optional(),
  details: VillaDetails.optional(),
  films: z.array(SceneFilm).optional(),
  video: z.string().optional(),
  audio: z.string().optional(),
  angles: z.array(z.strictObject({ label: z.string(), scene: z.string() })).optional(),
  orbit: Orbit.optional(),
  explore: z.string().optional(),
  views: z.array(z.strictObject({ id: Id, label: z.string(), image: z.string() })).optional(),
  floor: z.number().optional(),
  showLabels: z.boolean().optional(),
  labelStyle: z.enum(["tag", "callout"]).optional(),
  /** The show / hide bar of the marker categories. Unset: with two or more on
   *  the scene; true (1.6): with one, too; false: never. */
  markerFilter: z.boolean().optional(),
  colorBy: z.string().optional(),
  filters: z
    .strictObject({ categories: z.array(z.string()).optional(), ranges: z.array(z.string()).optional(), search: z.boolean().optional() })
    .optional(),
  hotspots: z.array(Hotspot).optional(),
  markers: z.array(Marker).optional(),
  /** 1.5 */
  routes: z.array(Route).optional(),
});

export const Category = z.strictObject({
  label: z.string(),
  options: z.array(z.strictObject({ value: z.string(), label: z.string(), color: z.string().optional() })),
});

export const ValueField = z.strictObject({ label: z.string(), unit: z.string().optional(), prefix: z.string().optional() });

export const About = z.strictObject({
  developer: z.string().optional(),
  location: z.string().optional(),
  tagline: z.string().optional(),
  description: z.string().optional(),
  facts: z.array(LabelValue).optional(),
  brochure: z.string().optional(),
  website: z.string().optional(),
  demo: z.boolean().optional(),
});

export const MarkerCategory = z.strictObject({
  label: z.string(),
  color: z.string().optional(),
  compact: z.boolean().optional(),
  landmark: z.boolean().optional(),
  /** An image path / URL, or (1.5) `builtin:<name>` (icons.ts). */
  icon: z.string().optional(),
  /** 1.5: how its pins look; wins over `compact` / `landmark`. label = name on
   *  a pill, badge = icon on a disc in the colour, glyph = icon on a see-through
   *  disc, dot = a small disc (name on hover). */
  style: z.enum(["label", "badge", "glyph", "dot"]).optional(),
  /** 1.5: the icon disc's size, screen pixels. */
  size: z.number().int().min(12).max(72).optional(),
  /** 1.6: its pins ripple. Unset: labels and dots do, badges and glyphs only
   *  where the pin opens a scene. */
  pulse: z.boolean().optional(),
});

export const PaymentPlan = z.strictObject({ name: z.string(), steps: z.array(LabelValue) });

// ── Version 1 additions ────────────────────────────────────────────────────

/** Which template the project is built on, pinned to a version. */
export const TemplateRef = z.strictObject({ id: Kebab, version: SemVer });

/** A phase, district, building, floor, unit… keyed by its stable id in
 *  `entities`. `type` names a level of the project's template. */
export const Entity = z.strictObject({
  type: Kebab,
  label: z.string(),
  parent: Id.optional(),
  categories: z.record(z.string(), z.string()).optional(),
  values: z.record(z.string(), z.number()).optional(),
  use: ResourceUse.optional(),
});

/** A reusable set of media (a 2-bedroom VR tour, a plan, a photo set), keyed
 *  by its stable id in `resources`. `scope` = "project" or the entity whose
 *  descendants may use it. */
export const Resource = z.strictObject({
  kind: Kebab,
  label: z.string(),
  scope: Id,
  meta: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  items: z.array(Media),
});

/** A stored file, keyed by its content hash (hex) in `assets`; media refer to
 *  it as `asset:<hash>`, so the same file is stored once. */
export const Asset = z.strictObject({
  path: z.string().min(1),
  mime: z.string().regex(/^[a-z]+\/[a-z0-9.+-]+$/, "use a MIME type, e.g. image/webp"),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  bytes: z.number().int().nonnegative().optional(),
});

export const AssetId = z.string().regex(/^[0-9a-f]{12,64}$/, "use the file's content hash (12–64 lower-case hex)");

const Shown = { visible: z.boolean().optional() };
const Side = z.enum(["left", "right"]).optional();
const Corner = z.enum(["bottom-left", "bottom-right"]).optional();
const LegendPlace = z.enum(["bottom", "bottom-left", "bottom-right"]).optional();
const PanelWidth = z.number().int().min(240).max(480).optional();

/** 1.1: the parts of the viewer a project can hide or move (defaults: ui.ts). */
export const UiComponents = z.strictObject({
  filter: z.strictObject({ ...Shown, position: Side, collapsed: z.boolean().optional(), width: PanelWidth }).optional(),
  /** The search box inside the filter panel. */
  search: z.strictObject(Shown).optional(),
  /** 1.4: the units as a list, a second tab of the filter panel. */
  unitList: z.strictObject(Shown).optional(),
  legend: z.strictObject({ ...Shown, position: LegendPlace }).optional(),
  markerBar: z.strictObject(Shown).optional(),
  floorPicker: z.strictObject({ ...Shown, position: Corner }).optional(),
  zoomControls: z.strictObject({ ...Shown, position: Corner }).optional(),
  /** About, gallery and full screen. */
  projectTools: z.strictObject({ ...Shown, position: Corner }).optional(),
  /** The trail only: the Back button always stays. */
  breadcrumb: z.strictObject(Shown).optional(),
  /** The card of a clicked unit or marker. */
  detailPanel: z.strictObject({ ...Shown, position: Side, mode: z.enum(["panel", "drawer"]).optional(), width: PanelWidth }).optional(),
});

/** 1.1: overrides below 768 px, where the filter and the card are bottom
 *  sheets (so they have no side or width). */
export const UiMobile = z.strictObject({
  filter: z.strictObject({ ...Shown, collapsed: z.boolean().optional() }).optional(),
  search: z.strictObject(Shown).optional(),
  /** 1.4: the units as a list, a second tab of the filter panel. */
  unitList: z.strictObject(Shown).optional(),
  legend: z.strictObject({ ...Shown, position: LegendPlace }).optional(),
  markerBar: z.strictObject(Shown).optional(),
  floorPicker: z.strictObject({ ...Shown, position: Corner }).optional(),
  zoomControls: z.strictObject({ ...Shown, position: Corner }).optional(),
  projectTools: z.strictObject({ ...Shown, position: Corner }).optional(),
  breadcrumb: z.strictObject(Shown).optional(),
  detailPanel: z.strictObject(Shown).optional(),
});

export const Ui = z.strictObject({
  preset: z.enum(["sidebar-left", "sidebar-right", "map-only"]).optional(),
  components: UiComponents.optional(),
  mobile: UiMobile.optional(),
});

/** A dot path into the API's JSON: "price", "pricing.net". */
const JsonPath = z.string().regex(/^[^.\s][^.]*(\.[^.]+)*$/, "use a field name, or a path such as pricing.net");
const HeaderName = z.string().regex(/^[A-Za-z0-9-]+$/, "use a header name, e.g. X-API-Key");

/** 1.2: one category or value of the project, filled from the API. */
export const DataField = z.strictObject({
  from: JsonPath,
  /** Categories: the API's text → option value. Text equal to an option's
   *  value or label needs no entry. */
  map: z.record(z.string(), z.string()).optional(),
  /** Show it only while these categories have one of these options (all must
   *  match), e.g. the price of available units only. Held back on the server. */
  showWhen: z.record(z.string(), z.array(z.string()).min(1)).optional(),
});

/** 1.2: how the API splits its list. Without it: one response has it all. */
export const Paging = z.discriminatedUnion("type", [
  /** ?page=1, 2, 3… until a page is empty (or shorter than `size`). */
  z.strictObject({ type: z.literal("page"), param: z.string().min(1), start: z.number().int().min(0).optional(), sizeParam: z.string().min(1).optional(), size: z.number().int().positive().optional() }),
  /** ?offset=0, 100, 200…: how many items were read so far. */
  z.strictObject({ type: z.literal("offset"), param: z.string().min(1), sizeParam: z.string().min(1).optional(), size: z.number().int().positive().optional() }),
  /** The response holds the next page's URL (same host), until it's empty. */
  z.strictObject({ type: z.literal("next"), path: JsonPath }),
]);

/** 1.2: the client's units API (read by units.ts, called only by the server).
 *  Never a secret in here: the token is the server's environment's. */
export const UnitsSource = z.strictObject({
  /** May be left out: the server's environment can give it instead. */
  url: z.string().min(1).optional(),
  /** How the token is sent. Default "none". */
  auth: z.enum(["none", "bearer", "api-key"]).optional(),
  /** With "api-key": the header's name. Default X-API-Key. */
  header: HeaderName.optional(),
  /** Where the list is in the response. Default: the response is the list. */
  list: JsonPath.optional(),
  paging: Paging.optional(),
  /** The API field `unitRef` is compared with. */
  matchBy: JsonPath,
  /** 1.3: which shapes are units of the API: "unitRef" (default), those that
   *  have one; "id", also every outline with live data, by its own id (the
   *  Units API standard: one ID everywhere, units-api.ts). */
  link: z.enum(["unitRef", "id"]).optional(),
  /** Category or value id → where it comes from. */
  fields: z.record(z.string(), DataField),
});

export const DataSource = z.strictObject({ units: UnitsSource.optional() });

export const Project = z.strictObject({
  /** Contract version the file was written for; absent = version 0. */
  schemaVersion: SemVer.optional(),
  template: TemplateRef.optional(),
  /** Increases with every save; a save based on an older revision is refused. */
  revision: z.number().int().nonnegative().optional(),
  name: z.string(),
  rootScene: z.string(),
  theme: z.strictObject({ brand: z.string().optional() }).optional(),
  /** 1.1: which on-screen parts show, and where (ui.ts). */
  ui: Ui.optional(),
  /** 1.2: where live data comes from; the viewer never sees it (units.ts). */
  dataSource: DataSource.optional(),
  categories: z.record(z.string(), Category).optional(),
  values: z.record(z.string(), ValueField).optional(),
  about: About.optional(),
  contact: z.strictObject({ phone: z.string().optional(), whatsapp: z.string().optional(), email: z.string().optional() }).optional(),
  gallery: z.array(Media).optional(),
  markerCategories: z.record(z.string(), MarkerCategory).optional(),
  /** 1.5: how routes between places show (routes.ts). */
  routes: RouteSettings.optional(),
  amenities: z.record(z.string(), z.string()).optional(),
  nearby: z.array(z.strictObject({ label: z.string(), distance: z.string().optional(), category: z.string().optional() })).optional(),
  paymentPlans: z.array(PaymentPlan).optional(),
  scenes: z.array(Scene),
  entities: z.record(Id, Entity).optional(),
  resources: z.record(Id, Resource).optional(),
  /** Project-wide resource assignments (the last level of inheritance). */
  use: ResourceUse.optional(),
  assets: z.record(AssetId, Asset).optional(),
  /** The editor's own data (reference images, lines, styles), opaque to the
   *  POC site and kept as-is by every tool that doesn't own it. */
  editor: z.record(z.string(), z.unknown()).optional(),
});

export type ContractProject = z.infer<typeof Project>;
export type ContractUi = z.infer<typeof Ui>;
export type ContractUiComponents = z.infer<typeof UiComponents>;
export type ContractUiMobile = z.infer<typeof UiMobile>;
export type ContractDataSource = z.infer<typeof DataSource>;
export type ContractUnitsSource = z.infer<typeof UnitsSource>;
export type ContractDataField = z.infer<typeof DataField>;
export type ContractScene = z.infer<typeof Scene>;
export type ContractHotspot = z.infer<typeof Hotspot>;
export type ContractMedia = z.infer<typeof Media>;
export type ContractMarker = z.infer<typeof Marker>;
export type ContractMarkerCategory = z.infer<typeof MarkerCategory>;
export type ContractRoute = z.infer<typeof Route>;
export type ContractRouteSettings = z.infer<typeof RouteSettings>;
export type ContractInfo = z.infer<typeof Info>;
export type ContractMediaSlot = z.infer<typeof MediaSlot>;
export type ContractMediaEntry = z.infer<typeof MediaEntry>;
export type ContractResourceUse = z.infer<typeof ResourceUse>;
export type ContractResourceRule = z.infer<typeof ResourceRule>;
export type ContractEntity = z.infer<typeof Entity>;
export type ContractResource = z.infer<typeof Resource>;
export type ContractAsset = z.infer<typeof Asset>;

/** A type with slot placeholders and `use` assignments taken out: what
 *  resolveProject gives (tuples such as Point keep their shape). */
type Resolved<T> = T extends readonly unknown[]
  ? { [K in keyof T]: Resolved<Exclude<T[K], ContractMediaSlot>> }
  : T extends object
    ? { [K in keyof T as K extends "use" ? never : K]: Resolved<T[K]> }
    : T;

/** A project as the viewer reads it: slots expanded, `asset:` refs replaced
 *  by paths, `resources` / `use` / `assets` consumed. */
export type ResolvedProject = Omit<Resolved<ContractProject>, "resources" | "assets" | "dataSource">;
