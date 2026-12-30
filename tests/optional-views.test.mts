import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveProject } from "../contract/resolve.ts";
import { validateProject } from "../contract/validate.ts";
import { forVisitors, fromContract, toContract } from "../lib/contract-adapter.ts";
import { checkDraft, emptyDraft, type Draft } from "../lib/draft.ts";
import { buildProject, floorNumber } from "../lib/project-init.ts";
import { FEATURE_IDS, FEATURES, validateAgainstTemplate, validateTemplate, type ContractTemplate } from "../lib/templates/manifest.ts";
import { loadTemplates } from "../scripts/kit-files.mts";

const templates = loadTemplates();
const file = (level: string, asset: string, mime: string, entity = level) => ({ id: `${asset}-${entity}`, asset: `${level}/${asset}`, entity, src: `/${asset}-${entity}`, name: asset, mime, bytes: 1, ...(mime.startsWith("video/") ? { still: { src: `/${asset}-${entity}.jpg`, width: 10, height: 10 }, frames: 48 } : { width: 10, height: 10 }) });

/** One item per level, each inside the last it may be in, with every scene's own file. */
function draft(t: ContractTemplate): Draft {
  const d = emptyDraft(t, "d");
  d.values.name = "P";
  t.levels.forEach((l, i) => {
    const parent = l.parents ? l.parents[0] : i ? t.levels.slice(0, i).findLast((x) => !x.parents)?.type : undefined;
    d.entities.push({ id: l.type, type: l.type, label: `${l.label} 1`, parent });
  });
  for (const a of t.assets) if (a.use === "scene-image" || a.use === "scene-video" || a.use === "orbit-video") d.files.push(file(a.level, a.id, a.mime[0]));
  return d;
}
const errors = (p: unknown) => validateProject(p).filter((i) => i.severity === "error");

for (const t of templates) {
  test(`${t.id}: nothing given, nothing shown`, () => {
    const { project } = buildProject(t, draft(t), (f) => f.src);
    assert.ok(!FEATURES.films.uses(project) && !FEATURES.angles.uses(project));
    // Every scene has its picture, a video's too; nothing the template doesn't offer is on.
    assert.deepEqual(project.scenes.filter((s) => !s.image || !s.size).map((s) => s.id), []);
    assert.deepEqual(FEATURE_IDS.filter((f) => FEATURES[f].uses(project) && !t.features.includes(f)), []);
    for (const a of t.assets) if (a.use === "orbit-video") assert.equal(project.scenes.find((s) => s.id === a.level)!.orbit!.frames, 48);
    // Every scene can be reached: from an outline or a pin, the floor picker, or as another side.
    const linked = new Set(project.scenes.flatMap((s) => [...(s.hotspots ?? []), ...(s.markers ?? [])].map((x) => x.link)));
    assert.deepEqual(project.scenes.filter((s) => s.id !== project.rootScene && !linked.has(s.id) && s.floor === undefined).map((s) => s.id), []);
    for (const s of project.scenes) assert.ok(![...(s.hotspots ?? [])].some((h) => h.labelStyle) && !(s.markers ?? []).some((m) => m.style || m.callout));
  });

  test(`${t.id}: every optional view and label style it offers reaches the project`, () => {
    const styled = t.levels.filter((l) => l.labelStyles && t.levels.some((x) => x !== l));
    for (const n of [0, 1, 2, 3, 4]) {
      const d = draft(t);
      for (const a of t.assets) if (a.use === "side-view" || a.use === "day-film" || a.use === "night-film" || a.use === "scene-audio") d.files.push(file(a.level, a.id, a.mime[0]));
      d.labels = Object.fromEntries(styled.map((l) => [l.type, l.labelStyles![n % l.labelStyles!.length]]));
      const { project } = buildProject(t, d, (f) => f.src);
      assert.deepEqual(errors(project), []);
      for (const a of t.assets) {
        const s = project.scenes.find((x) => x.id === a.level);
        if (a.use === "day-film" || a.use === "night-film") assert.ok(s!.films!.some((f) => f.video === `/${a.id}-${a.level}`));
        if (a.use === "scene-audio") assert.equal(s!.audio, `/${a.id}-${a.level}`);
        if (a.use !== "side-view") continue;
        const side = project.scenes.find((x) => x.id === s!.angles!.find((x) => x.label === a.view)!.scene)!;
        assert.deepEqual(side.angles, s!.angles);
        assert.equal(side.angles![0].scene, a.level);
        assert.equal(side.parent, s!.parent);
        assert.deepEqual(side.hotspots, s!.hotspots);
      }
      for (const l of styled) {
        const on = project.scenes.flatMap((s) => [...(s.hotspots ?? []), ...(s.markers ?? [])]).find((x) => x.id === l.type);
        if (!on) continue;
        const got = "points" in on ? on.labelStyle : on.callout ? "card" : on.style;
        // A card needs the item's own picture.
        if (d.labels[l.type] !== "card" || project.scenes.find((s) => s.id === l.type)?.image) assert.equal(got, d.labels[l.type], l.type);
      }
      assert.deepEqual(toContract(fromContract(project), project), project);
    }
  });
}

test("one night video only, and a side without its front", () => {
  const t = templates.find((x) => x.id === "skyline-towers")!;
  const d = draft(t);
  d.files.push(file("building", "night-video", "video/mp4"));
  const { project } = buildProject(t, d, (f) => f.src);
  assert.deepEqual(project.scenes.find((s) => s.id === "building")!.films, [{ id: "night", label: "Night View", icon: "night", video: "/night-video-building", poster: "/night-video-building.jpg" }]);
  const lone = { ...d, files: d.files.filter((f) => f.asset !== "building/facade").concat(file("building", "back", "image/webp")) };
  assert.ok(checkDraft(t, lone).some((i) => i.path === "files.building/back.building"));
});

test("a template can't offer a view its features or shapes don't have", () => {
  const t = templates.find((x) => x.id === "skyline-towers")!;
  assert.deepEqual(validateTemplate(t).filter((i) => i.severity === "error"), []);
  assert.ok(validateTemplate({ ...t, features: t.features.filter((f) => f !== "angles") }).some((i) => i.path === "assets.back"));
  assert.ok(validateTemplate({ ...t, levels: t.levels.map((l) => (l.type === "building" ? { ...l, labelStyles: ["dot"] } : l)) }).some((i) => i.path === "levels.building.labelStyles"));
});

test("floor plans get the floor picker and Explore Plan, and same-named floors stay apart in the to-do list", () => {
  assert.deepEqual(["Floor 12", "3rd floor", "Ground floor", "G", "Basement 2", "B1", "Garden", "Penthouse"].map((label) => floorNumber({ label })), [12, 3, 0, 0, -2, -1, undefined, undefined]);
  assert.equal(floorNumber({ label: "Penthouse", values: { floor: 30 } }), 30);
  const t = templates.find((x) => x.id === "skyline-towers")!;
  const d = draft(t);
  const at = (id: string, type: string, label: string, parent?: string) => ({ id, type, label, parent });
  d.entities = [at("skyline", "skyline", "S"), ...["a", "b"].flatMap((x) => [at(x, "building", `Tower ${x}`, "skyline"), at(`${x}1`, "floor", "Floor 1", x), at(`${x}1u`, "unit", "101", `${x}1`)])];
  d.files = [file("skyline", "skyline", "image/webp"), ...["a", "b"].flatMap((x) => [file("building", "facade", "image/webp", x), file("floor", "plan", "image/webp", `${x}1`)])];
  const { project, notes } = buildProject(t, d, (f) => f.src);
  const floor = project.scenes.find((s) => s.id === "a1")!;
  assert.deepEqual([floor.floor, floor.fit, floor.explore], [1, "contain", "Explore Plan"]);
  assert.ok(notes.some((n) => n.startsWith("Tower a · Floor 1: 1 item")) && notes.some((n) => n.startsWith("Tower b · Floor 1: 1 item")));
});

test("a scene's filters list each field once, whatever levels it holds", () => {
  const t = templates.find((x) => x.id === "masterplan-villas")!;
  const d = draft(t);
  // A villa and a unit side by side in the cluster: both levels have Status and Price.
  d.entities.find((e) => e.type === "unit")!.parent = "cluster";
  const { project } = buildProject(t, d, (f) => f.src);
  const filters = project.scenes.find((s) => s.id === "cluster")!.filters!;
  assert.ok(filters.categories!.includes("status"));
  for (const list of [filters.categories!, filters.ranges!]) assert.deepEqual(list, [...new Set(list)]);
});

test("an area or pin hidden in the editor doesn't reach visitors of a template project", () => {
  const t = templates.find((x) => x.id === "floors-first")!;
  const { project: base } = buildProject(t, draft(t), (f) => f.src);
  const edited = fromContract(base);
  const scene = edited.scenes.find((s) => s.shapes.some((x) => x.kind === "polygon"))!;
  const area = scene.shapes.find((x) => x.kind === "polygon")!;
  area.hidden = true;
  scene.shapes.push({ id: "pin-1", label: "Pin", kind: "pin", points: [[1, 1]], hidden: true });
  const out = toContract(edited, base);
  const shown = forVisitors(out).scenes.find((s) => s.id === scene.id)!;
  assert.ok(!shown.hotspots?.some((h) => h.id === area.id));
  assert.ok(!shown.markers?.some((m) => m.id === "pin-1"));
  // The editor still has both when it opens the project again.
  const again = fromContract(out).scenes.find((s) => s.id === scene.id)!;
  assert.equal(again.shapes.filter((x) => x.hidden).length, 2);
});

test("villas get their page from shared media, live from the project; landmark icons become pins", () => {
  const t = templates.find((x) => x.id === "masterplan-villas")!;
  const d = draft(t);
  d.values.location = "Al Ain";
  Object.assign(d.entities.find((e) => e.id === "villa")!, { label: "Villa 7", categories: { status: "available", typology: "villa-4br" }, values: { area: 500, price: 9 } });
  d.entities.push({ id: "bare", type: "villa", label: "Villa 8", parent: "cluster", categories: { status: "sold", typology: "villa-5br" }, values: { area: 400 } });
  const media = (id: string, kind: string, mime: string) => {
    (d.resources ??= []).push({ id, kind, label: id, scope: "project" });
    d.files.push({ ...file("villa", kind, mime), id: `f-${id}`, entity: undefined, resource: id, src: `/${id}` });
  };
  media("plan-4", "plan", "image/webp");
  media("sheet", "cutsheet", "application/pdf");
  media("rooms", "interior", "image/webp");
  d.use = { plan: [{ when: { typology: "villa-4br" }, resource: "plan-4" }], cutsheet: "sheet", interior: "rooms" };
  d.files.push(file("villa", "back", "image/webp"));
  d.files.push({ ...file("site", "landmark-icons", "image/svg+xml"), name: "community-mosque.svg" });
  assert.deepEqual(checkDraft(t, d).filter((i) => i.path.startsWith("use") || i.path.startsWith("files")), []);
  const { project } = buildProject(t, d, (f) => f.src);
  assert.deepEqual(errors(project), []);
  assert.deepEqual(validateAgainstTemplate(project, t).filter((i) => i.path !== "(project)" && !i.path.startsWith("entities.")), []);
  assert.deepEqual(toContract(fromContract(project), project), project);

  const shown = resolveProject(project);
  const page = shown.scenes.find((s) => s.id === "villa")!.details!;
  assert.deepEqual([page.kind, page.auto, page.plan, page.cutsheet, page.interior, page.tour], ["villa", true, "/plan-4", "/sheet", ["/rooms"], undefined]);
  assert.deepEqual(page.location!.map((r) => r.value), ["Al Ain", "Masterplan 1", "District 1", "Cluster 1"]);
  assert.deepEqual(page.gallery, ["/facade-villa", "/back-villa"]);
  assert.deepEqual(shown.scenes.find((s) => s.id === "villa-back-view")!.details, page);
  // No picture of its own: the page opens from its card, with what is shared with it (no 4-bedroom plan).
  const card = shown.scenes.find((s) => s.id === "cluster")!.hotspots!.find((h) => h.id === "bare")!;
  assert.equal(card.link, undefined);
  assert.deepEqual([card.info!.details!.image, card.info!.details!.plan], ["/rooms", undefined]);

  const site = shown.scenes.find((s) => s.id === "site")!;
  const pin = site.markers!.find((m) => m.category === "landmark")!;
  assert.deepEqual([pin.label, pin.icon], ["Community mosque", "/landmark-icons-site"]);
  assert.equal(shown.markerCategories!.landmark.landmark, true);
});
