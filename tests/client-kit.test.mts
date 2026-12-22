/** The client kit follows its own standard, and its checks find what doesn't. */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { checkUnitsResponse } from "../contract/units-api.ts";
import { checkApi, checkFiles, checkSheet, compareIds, FILE_KINDS, unitLevels } from "../lib/client-kit.ts";
import { applySheet, UNIT_ID } from "../lib/draft-import.ts";
import { emptyDraft } from "../lib/draft.ts";
import { buildProject } from "../lib/project-init.ts";
import { readWorkbook } from "../lib/sheet.ts";
import { FILE_TYPES } from "../lib/unit-files.ts";
import { kitFiles, loadTemplates } from "../scripts/kit-files.mts";

const guide = (name: string) => readFileSync(new URL(`../client-kit/${name}`, import.meta.url), "utf8");
const templates = loadTemplates();
const floors = templates.find((t) => t.id === "floors-first")!;
const HEADERS = [UNIT_ID, "Building", "Floor", "Residence", "Residence type", "Status", "Total area", "View"];
const ROWS = [["C1-401", "Coral One", "Floor 4", "401", "1 Bedroom", "Available", "74.3", "Sea"], ["C1-402", "Coral One", "Floor 4", "402", "Studio", "Sold", "44.5", "City"]];

test("generated files are up to date (npm run kit:build)", () => {
  for (const [file, content] of kitFiles()) assert.ok(existsSync(file) && Buffer.from(content).equals(readFileSync(file)), file);
});

test("every workbook reads back, and a row filled from its own options passes", () => {
  for (const t of templates) {
    const [units, options] = readWorkbook("w.xlsx", readFileSync(new URL(`../client-kit/workbooks/${t.id}.xlsx`, import.meta.url)));
    assert.equal(units.headers[0], UNIT_ID);
    const level = unitLevels(t)[0];
    // A path of names down to the unit, skipping levels that aren't above it.
    const path = new Set<string>();
    for (let l: (typeof t.levels)[number] | undefined = level; l; l = t.levels[t.levels.indexOf(l) - 1]) path.add(l.label);
    const row = units.headers.map((h, i) => (i === 0 ? "A-1" : path.has(h) ? `${h} 1` : t.levels.some((l) => l.label === h) ? "" : options.headers.includes(h) ? options.rows[0][options.headers.indexOf(h)] : "10"));
    const own = units.headers.map((h, i) => (i > 0 && !path.has(h) && !new RegExp(`^(${level.label} )`).test(h) && !(t.fields[level.type] ?? []).some((f) => f.label === h) ? "" : row[i]));
    assert.deepEqual(checkSheet(t, units.headers, [own]).findings, [], t.id);
  }
});

test("the sheet check", () => {
  assert.deepEqual(checkSheet(floors, HEADERS, ROWS).ids, ["C1-401", "C1-402"]);
  assert.deepEqual(checkSheet(floors, HEADERS, ROWS).findings.map((f) => f.level), ["warning"], "View is the client's own column");
  const bad = [["C1 401", ...ROWS[0].slice(1)], ["C1-402", "Coral One", "Floor 4", "402", "Studio", "Gone", "", ""], ["C1-402", "Coral One", "Floor 4", "403", "Studio", "Sold", "40", ""]];
  const texts = checkSheet(floors, HEADERS, bad).findings.filter((f) => f.level === "error").map((f) => f.text);
  assert.equal(texts.length, 4, texts.join("\n"));
  for (const part of ["Row 2: Unit ID “C1 401”", "Row 4: Unit ID “C1-402” is already on row 3", "Total area is empty on 1 row (3)", "Row 3: Status “Gone”"]) assert.ok(texts.some((x) => x.startsWith(part)), part);
});

test("New project keeps the Unit ID as the outline's unitRef", () => {
  const d = { ...emptyDraft(floors, "x"), values: { name: "Test" } };
  const { entities, problems } = applySheet(floors, d, HEADERS, ROWS);
  assert.deepEqual(problems, []);
  assert.deepEqual(entities.filter((e) => e.type === "unit").map((e) => e.ref), ["C1-401", "C1-402"]);
  const floor = entities.find((e) => e.type === "floor")!;
  const file = { id: "f", asset: "floor/plan", entity: floor.id, name: "p.webp", src: "/p.webp", mime: "image/webp", bytes: 1, width: 10, height: 10 };
  const { project } = buildProject(floors, { ...d, entities, files: [file as never] }, () => "/p.webp");
  assert.deepEqual(project.scenes.flatMap((s) => s.hotspots ?? []).map((h) => h.unitRef), ["C1-401", "C1-402"]);
});

test("the file check", () => {
  const check = (paths: string[]) => checkFiles(paths, ["C1-401"], ["2br"]).map((f) => `${f.level}: ${f.text}`);
  assert.deepEqual(check(["plans/C1-401-plan.jpg", "2br-photo-1.jpg", "2br-tour-living-room.jpg", "c1-401-cutsheet.pdf", "project/any name.png", "__MACOSX/x", ".DS_Store"]), []);
  const bad = check(["C1-401.pdf", "C9-1-plan.jpg", "2br-photo.jpg", "C1-401-plan.gif", "a/C1-401-plan.jpg", "b/c1-401-plan.jpg"]);
  assert.equal(bad.length, 5, bad.join("\n"));
});

test("the guides' own examples follow the standard", () => {
  assert.deepEqual(checkUnitsResponse(JSON.parse(/```json\n([\s\S]*?)```/.exec(guide("UNITS-API.md"))![1])), []);
  const names = [...guide("FILES.md").matchAll(/`([^`<]+\.(?:jpg|pdf|mp4|glb))`/g)].map((m) => m[1]);
  assert.ok(names.length >= 6);
  assert.deepEqual(checkFiles(names, ["C1-401"], ["2br", "penthouse", "villa-4br"]).filter((f) => f.level === "error"), []);
  for (const { ext } of Object.values(FILE_KINDS)) for (const e of ext) assert.ok(FILE_TYPES.test(`x.${e}`), e);
});

test("the API check: a good one passes, a careless one is told why", async () => {
  const unit = (n: number) => ({ id: `A-${n}`, kind: "apartment", type: "2br", status: "available", price: null });
  const all = Array.from({ length: 250 }, (_, i) => unit(i + 1));
  const api = (careful: boolean) => async (href: string, init: RequestInit) => {
    const q = new URL(href).searchParams, page = Number(q.get("page") ?? 1), pageSize = Number(q.get("pageSize") ?? 200);
    const error = (status: number, code: string) => Response.json({ error: { code, message: "x" } }, { status });
    if (careful && !(init.headers as Record<string, string>).Authorization) return error(401, "unauthorized");
    if (careful && page < 1) return error(400, "bad_request");
    const units = careful ? all.slice((page - 1) * pageSize, page * pageSize) : all.slice(0, 200);
    return Response.json({ apiVersion: "1.0", projectId: "p", currency: "AED", areaUnit: "sqm", updatedAt: "2026-01-01T00:00:00Z", page: careful ? page : Math.max(1, page), pageSize, total: 250, units });
  };
  const good = await checkApi("https://x.example/u", "t", api(true));
  assert.deepEqual([good.ids.length, good.findings], [250, []]);
  const bad = await checkApi("http://x.example/u", "t", api(false));
  assert.ok(bad.findings.some((f) => /https/.test(f.text)) && bad.findings.some((f) => /repeats units/.test(f.text)));
  assert.deepEqual(compareIds(["A", "B"], ["B", "C"]).map((f) => f.text), ["In the sheet but not the API: A", "In the API but not the sheet: C"]);
});
