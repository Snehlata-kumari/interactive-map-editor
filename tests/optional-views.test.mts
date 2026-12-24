import assert from "node:assert/strict";
import { test } from "node:test";
import { validateProject } from "../contract/validate.ts";
import { fromContract, toContract } from "../lib/contract-adapter.ts";
import { checkDraft, emptyDraft, type Draft } from "../lib/draft.ts";
import { buildProject } from "../lib/project-init.ts";
import { FEATURES, validateTemplate, type ContractTemplate } from "../lib/templates/manifest.ts";
import { loadTemplates } from "../scripts/kit-files.mts";

const templates = loadTemplates();
const file = (level: string, asset: string, mime: string, entity = level) => ({ id: `${asset}-${entity}`, asset: `${level}/${asset}`, entity, src: `/${asset}-${entity}`, name: asset, mime, bytes: 1, width: 10, height: 10 });

/** One item per level, each inside the last it may be in, with every scene's own file. */
function draft(t: ContractTemplate): Draft {
  const d = emptyDraft(t, "d");
  d.values.name = "P";
  t.levels.forEach((l, i) => {
    const parent = l.parents ? l.parents[0] : i ? t.levels.slice(0, i).findLast((x) => !x.parents)?.type : undefined;
    d.entities.push({ id: l.type, type: l.type, label: l.label, parent });
  });
  for (const a of t.assets) if (a.use === "scene-image" || a.use === "scene-video" || a.use === "orbit-video") d.files.push(file(a.level, a.id, a.mime[0]));
  return d;
}
const errors = (p: unknown) => validateProject(p).filter((i) => i.severity === "error" && !/image|size/.test(i.path));

for (const t of templates) {
  test(`${t.id}: nothing given, nothing shown`, () => {
    const { project } = buildProject(t, draft(t), (f) => f.src);
    assert.ok(!FEATURES.films.uses(project) && !FEATURES.angles.uses(project));
    for (const s of project.scenes) assert.ok(![...(s.hotspots ?? [])].some((h) => h.labelStyle) && !(s.markers ?? []).some((m) => m.style || m.callout));
  });

  test(`${t.id}: every optional view and label style it offers reaches the project`, () => {
    const styled = t.levels.filter((l) => l.labelStyles && t.levels.some((x) => x !== l));
    for (const n of [0, 1, 2, 3, 4]) {
      const d = draft(t);
      for (const a of t.assets) if (a.use === "side-view" || a.use === "day-film" || a.use === "night-film") d.files.push(file(a.level, a.id, a.mime[0]));
      d.labels = Object.fromEntries(styled.map((l) => [l.type, l.labelStyles![n % l.labelStyles!.length]]));
      const { project } = buildProject(t, d, (f) => f.src);
      assert.deepEqual(errors(project), []);
      for (const a of t.assets) {
        const s = project.scenes.find((x) => x.id === a.level);
        if (a.use === "day-film" || a.use === "night-film") assert.ok(s!.films!.some((f) => f.video === `/${a.id}-${a.level}`));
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
  assert.deepEqual(project.scenes.find((s) => s.id === "building")!.films, [{ id: "night", label: "Night View", icon: "night", video: "/night-video-building" }]);
  const lone = { ...d, files: d.files.filter((f) => f.asset !== "building/facade").concat(file("building", "back", "image/webp")) };
  assert.ok(checkDraft(t, lone).some((i) => i.path === "files.building/back.building"));
});

test("a template can't offer a view its features or shapes don't have", () => {
  const t = templates.find((x) => x.id === "skyline-towers")!;
  assert.deepEqual(validateTemplate(t).filter((i) => i.severity === "error"), []);
  assert.ok(validateTemplate({ ...t, features: t.features.filter((f) => f !== "angles") }).some((i) => i.path === "assets.back"));
  assert.ok(validateTemplate({ ...t, levels: t.levels.map((l) => (l.type === "building" ? { ...l, labelStyles: ["dot"] } : l)) }).some((i) => i.path === "levels.building.labelStyles"));
});
