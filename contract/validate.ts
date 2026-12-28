/**
 * Checks a project file against the contract, in two passes:
 * 1. shape: every field has the right type (schema.ts). Unknown fields are
 *    warnings (the viewer ignores them; often a typo).
 * 2. references: links, parents, categories, entities, resources, assets…
 *    point at things that exist (only once the shape is right).
 * Every issue names its place by ids, not array positions:
 * `scenes[mistral].hotspots[mis-4001].link`.
 */
import type { z } from "zod";
import { isSlot, lineage, openerOf, pickResource, expandMedia, type Owner } from "./resolve.ts";
import { Project, type ContractInfo, type ContractMediaEntry, type ContractProject, type ContractResourceUse } from "./schema.ts";
import { resolveUi } from "./ui.ts";
import { unitRefs } from "./units.ts";
import { CONTRACT_VERSION, majorOf } from "./version.ts";

export interface Issue {
  severity: "error" | "warning";
  path: string;
  message: string;
}

/** A zod path as ids: array items with an `id` show it, others their position. */
function pathOf(root: unknown, path: readonly PropertyKey[]): string {
  let out = "";
  let node: unknown = root;
  for (const key of path) {
    if (Array.isArray(node) && typeof key === "number") {
      const item: unknown = node[key];
      const id = item && typeof item === "object" && "id" in item && typeof item.id === "string" ? item.id : String(key);
      out += `[${id}]`;
      node = item;
    } else {
      out += out ? `.${String(key)}` : String(key);
      node = node && typeof node === "object" ? (node as Record<PropertyKey, unknown>)[key] : undefined;
    }
  }
  return out || "(project)";
}

function shapeIssues(json: unknown, issues: z.core.$ZodIssue[]): Issue[] {
  return issues.map((i) =>
    i.code === "unrecognized_keys"
      ? { severity: "warning", path: pathOf(json, i.path), message: `unknown field${i.keys.length > 1 ? "s" : ""} ${i.keys.map((k) => `"${k}"`).join(", ")}: ignored by the viewer (a typo?)` }
      : { severity: "error", path: pathOf(json, i.path), message: i.message },
  );
}

/** Every issue in a parsed project file (JSON). An empty list = valid. */
export function validateProject(json: unknown): Issue[] {
  const version = json && typeof json === "object" && "schemaVersion" in json ? json.schemaVersion : undefined;
  if (typeof version === "string" && majorOf(version) > majorOf(CONTRACT_VERSION))
    return [{ severity: "error", path: "schemaVersion", message: `written for contract ${version}; this app reads up to ${CONTRACT_VERSION}` }];
  const parsed = Project.safeParse(json);
  const issues = parsed.success ? [] : shapeIssues(json, parsed.error.issues);
  if (issues.some((i) => i.severity === "error")) {
    issues.push({ severity: "warning", path: "(project)", message: "references not checked: fix the errors above first" });
    return issues;
  }
  // Only unknown-field warnings (or nothing): the shape is right, so the
  // file itself can be read as a project (the parse result drops unknown keys).
  return [...issues, ...referenceIssues(json as ContractProject)];
}

const pct = (n: number) => n >= 0 && n <= 100;
const inPct = (pt: readonly number[]) => pt.every(pct);

function referenceIssues(p: ContractProject): Issue[] {
  const out: Issue[] = [];
  const error = (path: string, message: string) => out.push({ severity: "error", path, message });
  const scenes = new Set<string>();
  for (const s of p.scenes) {
    if (scenes.has(s.id)) error(`scenes[${s.id}]`, `scene id "${s.id}" is used twice`);
    scenes.add(s.id);
  }
  const entities = p.entities ?? {};
  const resources = p.resources ?? {};
  const assets = p.assets ?? {};

  if (p.scenes.length && !scenes.has(p.rootScene)) error("rootScene", `"${p.rootScene}" is not a scene`);

  // Layout: allowed, but probably not meant.
  if (p.ui) {
    const warn = (path: string, message: string) => out.push({ severity: "warning", path, message });
    const { desktop, mobile } = resolveUi(p.ui);
    const filtered = p.scenes.filter((s) => s.filters);
    if (filtered.length && !desktop.filter.visible && !mobile.filter.visible) warn("ui.components.filter", "the filter panel (and its search) is hidden: visitors can't narrow down the units");
    // Only video scenes float the filter over the map, where the card can cover it.
    if (desktop.filter.visible && desktop.detailPanel.visible && desktop.filter.position === desktop.detailPanel.position && filtered.some((s) => s.video))
      warn("ui.components.detailPanel", `on the ${desktop.detailPanel.position}, like the filter: the card covers it on video scenes`);
  }

  checkDataSource();

  /** A shape's / entity's categories and values exist in the project. */
  const checkData = (path: string, x: { categories?: Record<string, string>; values?: Record<string, number> }) => {
    for (const [c, v] of Object.entries(x.categories ?? {})) {
      const category = p.categories?.[c];
      if (!category) error(`${path}.categories.${c}`, `category "${c}" is not defined in categories`);
      else if (!category.options.some((o) => o.value === v)) error(`${path}.categories.${c}`, `"${v}" is not one of its options`);
    }
    for (const v of Object.keys(x.values ?? {})) if (!p.values?.[v]) error(`${path}.values.${v}`, `value "${v}" is not defined in values`);
  };

  for (const [k, c] of Object.entries(p.markerCategories ?? {}))
    if (c.landmark && !c.style && !c.icon && p.scenes.some((s) => s.markers?.some((m) => m.category === k && !m.icon)))
      error(`markerCategories.${k}`, "landmark markers need an icon (the category's or each marker's)");

  for (const s of p.scenes) {
    const at = `scenes[${s.id}]`;
    if (s.parent && !scenes.has(s.parent)) error(`${at}.parent`, `scene "${s.parent}" not found`);
    if (s.colorBy && !p.categories?.[s.colorBy]) error(`${at}.colorBy`, `"${s.colorBy}" is not a category`);
    if (s.focus && !inPct(s.focus)) error(`${at}.focus`, "must be image percentages (0–100)");
    if (s.hotspotColor && !/^#[0-9a-f]{6}$/i.test(s.hotspotColor)) error(`${at}.hotspotColor`, `"${s.hotspotColor}" is not a #rrggbb colour`);
    for (const c of s.filters?.categories ?? []) if (!p.categories?.[c]) error(`${at}.filters.categories`, `"${c}" is not a category`);
    for (const v of s.filters?.ranges ?? []) if (!p.values?.[v]) error(`${at}.filters.ranges`, `"${v}" is not a value`);
    for (const a of s.angles ?? []) if (!scenes.has(a.scene)) error(`${at}.angles`, `"${a.label}" → scene "${a.scene}" not found`);
    if (s.angles?.length && !s.angles.some((a) => a.scene === s.id)) error(`${at}.angles`, "should list this scene too");
    for (const [c, colors] of Object.entries(s.palette ?? {}))
      for (const v of Object.keys(colors))
        if (!p.categories?.[c]?.options.some((o) => o.value === v)) error(`${at}.palette.${c}.${v}`, "not a category option");
    if (s.hotspotOpacity && ![s.hotspotOpacity.rest, s.hotspotOpacity.lit].every((n) => n >= 0 && n <= 1)) error(`${at}.hotspotOpacity`, "values must be 0–1");
    if (s.details?.planScene && !scenes.has(s.details.planScene)) error(`${at}.details.planScene`, `scene "${s.details.planScene}" not found`);
    if (s.details?.status && !p.categories?.status?.options.some((o) => o.value === s.details?.status))
      error(`${at}.details.status`, `"${s.details.status}" is not a status option`);

    const hotspotIds = new Set<string>();
    for (const h of s.hotspots ?? []) {
      const hat = `${at}.hotspots[${h.id}]`;
      if (hotspotIds.has(h.id)) error(hat, `hotspot id "${h.id}" is used twice in this scene`);
      hotspotIds.add(h.id);
      if (h.slot && !s.orbit) error(`${hat}.slot`, "only for orbit scenes");
      else if (h.slot && !s.orbit?.tower) error(`${hat}.slot`, "needs the orbit's tower");
      else if (h.slot && s.orbit?.tower && (h.slot.floor < 1 || h.slot.floor > s.orbit.tower.floors)) error(`${hat}.slot`, "floor out of range");
      if (!(h.slot && !h.points.length) && (h.points.length < 3 || !h.points.every(inPct))) error(`${hat}.points`, "needs ≥ 3 points in 0–100");
      if (h.link && !scenes.has(h.link)) error(`${hat}.link`, `scene "${h.link}" not found`);
      if (h.entity && !entities[h.entity]) error(`${hat}.entity`, `entity "${h.entity}" not found`);
      const chain = lineage(entities, h.entity);
      checkUse(hat, h.use, (scope) => scope === "project" || chain.includes(entities[scope]));
      checkData(hat, h);
    }
    const markerIds = new Set<string>();
    for (const m of s.markers ?? []) {
      const mat = `${at}.markers[${m.id}]`;
      if (markerIds.has(m.id)) error(mat, `marker id "${m.id}" is used twice in this scene`);
      markerIds.add(m.id);
      if (!inPct(m.point)) error(`${mat}.point`, "not in 0–100");
      if (m.category && !p.markerCategories?.[m.category]) error(`${mat}.category`, `"${m.category}" is not in markerCategories`);
      if (m.link && !scenes.has(m.link)) error(`${mat}.link`, `scene "${m.link}" not found`);
      if (m.callout && !m.link) error(`${mat}.callout`, "needs a link");
    }
    const places = new Set([...hotspotIds, ...markerIds]);
    const routeIds = new Set<string>();
    for (const r of s.routes ?? []) {
      const rat = `${at}.routes[${r.id}]`;
      if (routeIds.has(r.id)) error(rat, `route id "${r.id}" is used twice in this scene`);
      routeIds.add(r.id);
      for (const end of ["from", "to"] as const) if (!places.has(r[end])) error(`${rat}.${end}`, `"${r[end]}" is not a marker or hotspot of this scene`);
      if (r.from === r.to) error(rat, "starts and ends at the same place");
      if (!(r.via ?? []).every(inPct)) error(`${rat}.via`, "not in 0–100");
    }
    const owners: [Owner, string, ContractInfo | undefined][] = [
      ...(s.hotspots ?? []).map((h): [Owner, string, ContractInfo | undefined] => [h, `${at}.hotspots[${h.id}]`, h.info]),
      ...(s.markers ?? []).map((m): [Owner, string, ContractInfo | undefined] => [{}, `${at}.markers[${m.id}]`, m.info]),
    ];
    if (s.details) owners.push([{}, at, { details: s.details }]);
    for (const [owner, xat, info] of owners) {
      for (const a of info?.amenities ?? []) if (!p.amenities?.[a]) error(`${xat}.info.amenities`, `"${a}" is not in amenities`);
      checkMedia(`${xat}.info.media`, owner, info?.media);
      checkMedia(`${xat}${xat === at ? "" : ".info"}.details.tour`, owner, info?.details?.tour);
      // An empty slot is fine on a page (the part is left out); a tie between rules isn't.
      for (const slot of Object.values(info?.details?.slots ?? {})) {
        const { conflict } = pickResource(p, xat === at ? (openerOf(p, s.id) ?? {}) : owner, slot);
        if (conflict) error(`${xat}.details.slots`, `slot "${slot}": equally specific rules give ${conflict.map((r) => `"${r}"`).join(" and ")}; add a rule that decides`);
      }
    }
  }

  // ── 1.2: live units ──

  function checkDataSource() {
    const warn = (path: string, message: string) => out.push({ severity: "warning", path, message });
    const refs = unitRefs(p);
    const source = p.dataSource?.units;
    if (!source) {
      if (refs.size) warn("dataSource", `${refs.size} unitRef(s) but no dataSource.units: they do nothing`);
      return;
    }
    const at = "dataSource.units";
    if (!refs.size) warn(at, "no outline is linked to a unit: nothing will be live");
    if (source.url !== undefined) checkUrl(`${at}.url`, source.url);
    if (source.header && source.auth !== "api-key") warn(`${at}.header`, 'only used with auth "api-key"');
    if (!Object.keys(source.fields).length) error(`${at}.fields`, "map at least one field");
    if (source.paging && source.paging.type !== "next" && source.paging.sizeParam && !source.paging.size) error(`${at}.paging`, "sizeParam needs a size");
    for (const [name, field] of Object.entries(source.fields)) {
      const fat = `${at}.fields.${name}`;
      const category = p.categories?.[name];
      if (category && p.values?.[name]) error(fat, `"${name}" is both a category and a value: rename one`);
      else if (!category && !p.values?.[name]) error(fat, `"${name}" is not a category or value`);
      if (field.map && !category) error(`${fat}.map`, "only for categories");
      for (const [from, to] of Object.entries(field.map ?? {}))
        if (category && !category.options.some((o) => o.value === to)) error(`${fat}.map`, `"${from}" → "${to}": not one of its options`);
      for (const [c, allowed] of Object.entries(field.showWhen ?? {})) {
        if (!source.fields[c] || !p.categories?.[c]) error(`${fat}.showWhen`, `"${c}" is not a category filled from the API`);
        else for (const v of allowed) if (!p.categories[c].options.some((o) => o.value === v)) error(`${fat}.showWhen`, `${c} = "${v}": not one of its options`);
      }
    }
  }
  /** Project files are shared and committed: https, and nothing secret. */
  function checkUrl(path: string, text: string) {
    if (!URL.canParse(text)) return error(path, "not a full URL");
    const url = new URL(text);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (url.protocol !== "https:" && !(local && url.protocol === "http:")) error(path, "must be https");
    if (url.username || url.password) error(path, "holds a login: keep it in the server's environment");
    for (const key of url.searchParams.keys())
      if (/token|secret|password|api[-_]?key|^key$|signature|^sig$/i.test(key)) error(path, `"${key}" looks like a secret: keep it in the server's environment`);
  }

  // ── v1: entities, resources, assets ──
  // (function declarations: the scene loop above calls checkMedia / checkUse)

  /** Slots resolve to exactly one resource; tour links name a label of the
   *  list as the viewer gets it (slots expanded). */
  function checkMedia(path: string, owner: Owner, list: ContractMediaEntry[] | undefined) {
    if (!list) return;
    for (const m of list) {
      if (!isSlot(m)) continue;
      const pick = pickResource(p, owner, m.use);
      if (pick.conflict) error(path, `slot "${m.use}": equally specific rules give ${pick.conflict.map((r) => `"${r}"`).join(" and ")}; add a rule that decides`);
      else if (!pick.resource) error(path, `slot "${m.use}": no resource assigned here, on its entity, its parents or the project`);
    }
    const media = expandMedia(p, owner, list);
    const labels = new Set(media.map((m) => m.label));
    for (const m of media)
      for (const l of m.links ?? []) if (!labels.has(l.to)) error(path, `tour link "${l.to}" (from "${m.label}") is not a media label`);
  }
  function checkUse(path: string, use: ContractResourceUse | undefined, allowed: (scope: string) => boolean) {
    for (const [slot, pick] of Object.entries(use ?? {})) {
      for (const rule of typeof pick === "string" ? [{ resource: pick, when: undefined }] : pick) {
        const r = resources[rule.resource];
        if (!r) error(`${path}.use.${slot}`, `resource "${rule.resource}" not found`);
        else if (!allowed(r.scope)) error(`${path}.use.${slot}`, `resource "${rule.resource}" belongs to "${r.scope}", which this isn't part of`);
        for (const [k, v] of Object.entries(rule.when ?? {})) {
          const category = p.categories?.[k];
          if (category) {
            if (!category.options.some((o) => o.value === v)) error(`${path}.use.${slot}`, `when ${k} = "${v}": not one of its options`);
          } else if (p.values?.[k]) {
            if (typeof v !== "number") error(`${path}.use.${slot}`, `when ${k}: "${k}" is a number, give a number`);
          } else error(`${path}.use.${slot}`, `when "${k}": not a category or value`);
        }
      }
    }
  }
  for (const [id, e] of Object.entries(entities)) {
    const at = `entities.${id}`;
    if (e.parent && !entities[e.parent]) error(`${at}.parent`, `entity "${e.parent}" not found`);
    const chain = lineage(entities, id);
    const last = chain[chain.length - 1];
    if (last.parent && entities[last.parent]) error(`${at}.parent`, "its parents loop back on themselves");
    checkData(at, e);
    checkUse(at, e.use, (scope) => scope === "project" || chain.includes(entities[scope]));
  }
  checkUse("(project)", p.use, (scope) => scope === "project");
  for (const [id, r] of Object.entries(resources))
    if (r.scope !== "project" && !entities[r.scope]) error(`resources.${id}.scope`, `"${r.scope}" is not "project" or an entity`);

  // Any `asset:<id>` string anywhere must be in `assets`.
  const walk = (node: unknown, path: string) => {
    if (typeof node === "string") {
      if (node.startsWith("asset:") && !assets[node.slice(6)]) error(path, `asset "${node.slice(6)}" not found in assets`);
    } else if (Array.isArray(node)) node.forEach((x, i) => walk(x, `${path}[${x && typeof x === "object" && "id" in x ? String(x.id) : i}]`));
    else if (node && typeof node === "object") for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k);
  };
  walk(p, "");
  return out;
}
