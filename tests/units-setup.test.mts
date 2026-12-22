/** Connecting an API from its own answer (lib/units-setup.ts), and layout edits (lib/ui-layout.ts). */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { ContractProject, ContractUi } from "../contract/schema.ts";
import { DEFAULT_UI, resolveUi, UI_PRESETS } from "../contract/ui.ts";
import { validateProject } from "../contract/validate.ts";
import { fromContract, toContract } from "../lib/contract-adapter.ts";
import { UI_COMPONENT_IDS } from "../lib/templates/manifest.ts";
import { ALL_PARTS, presetsFor, setPart, setPreset } from "../lib/ui-layout.ts";
import { apiFields, connect, findLists, guessPaging, matchChoices, previewUnits, suggestFields, tokenVariable, urlProblem, withMap } from "../lib/units-setup.ts";

const square: [number, number][] = [[0, 0], [10, 0], [10, 10]];
const project: ContractProject = {
  name: "Test", rootScene: "map",
  categories: {
    status: { label: "Status", options: [{ value: "available", label: "Available" }, { value: "sold", label: "Sold" }] },
    facade: { label: "Façade", options: [{ value: "type-3", label: "Type 3" }] },
  },
  values: { price: { label: "Price", prefix: "AED " }, area: { label: "Plot area", unit: "m²" } },
  scenes: [{
    id: "map", title: "Map", image: "/a.webp", size: [100, 100], colorBy: "status",
    hotspots: [
      { id: "h1", label: "V-1", points: square, categories: { status: "available" }, values: { price: 1 } },
      { id: "h2", label: "V-2", points: square, categories: { status: "sold" } },
      { id: "gate", label: "Gate", points: square },
    ],
  }],
};
/** A client's own shape: other names, words and nesting. */
const answer = {
  meta: { page: 1, limit: 2, totalCount: 3 },
  data: { rows: [
    { unitLabel: "V-1", unitId: "x9", block: "A", state: "SOLD", pricing: { net: "1,250,000" }, plotArea: 800.5, facadeOption: "Type_3" },
    { unitLabel: "V-2", unitId: "x8", block: "A", state: "Available", pricing: { net: "900,000" }, plotArea: 700, facadeOption: "Type_3" },
  ] },
};

test("an unknown API: the list, paging, unit and fields are found from its answer", () => {
  assert.deepEqual(findLists(answer), [{ path: "data.rows", size: 2 }]);
  assert.deepEqual(guessPaging(answer, "https://a.example/units?limit=2", 2), { paging: { type: "page", param: "page", sizeParam: "limit", size: 2 }, total: 3 });
  assert.deepEqual(guessPaging({ next: "/units?after=2", items: [] }, undefined, 2).paging, { type: "next", path: "next" });
  assert.deepEqual(guessPaging({ skip: 0, take: 50, count: 90 }, undefined, 50), { paging: { type: "offset", param: "skip", sizeParam: "take", size: 50 }, total: 90 });
  assert.deepEqual(guessPaging([{ id: 1 }], undefined, 1), { total: undefined });

  const items = answer.data.rows, fields = apiFields(items), editor = fromContract(project);
  const [best] = matchChoices(editor, items, fields);
  assert.deepEqual(best, { path: "unitLabel", link: "label", matched: 2, of: 2 }, "the gate is not a unit");
  const guess = suggestFields(project, fields);
  assert.deepEqual(Object.fromEntries(Object.entries(guess).map(([k, f]) => [k, f.from])), { status: "state", facade: "facadeOption", price: "pricing.net", area: "plotArea" });
  assert.deepEqual(withMap(project, "facade", guess.facade, fields), { from: "facadeOption", map: { Type_3: "type-3" } });
});

test("connecting by name gives units their ID, saves as a valid project and shows what the site shows", () => {
  const items = answer.data.rows, editor = fromContract(project);
  const source = { url: "https://a.example/units", list: "data.rows", matchBy: "unitLabel", fields: { status: { from: "state" }, price: { from: "pricing.net", showWhen: { status: ["available"] } } } };
  const next = connect(editor, source, "label", items);
  const saved = toContract(next, project);
  assert.deepEqual(saved.dataSource, { units: source });
  assert.deepEqual(saved.scenes[0].hotspots!.map((h) => h.unitRef), ["V-1", "V-2", undefined]);
  assert.deepEqual(validateProject(saved), []);
  const { units, report } = previewUnits(next, items);
  assert.equal(report.missing.length, 0);
  assert.deepEqual(units, [{ id: "V-1", categories: { status: "sold" }, values: {}, hide: ["price"] }, { id: "V-2", categories: { status: "available" }, values: { price: 900000 } }]);
  const off = { ...next, contract: { ...next.contract, dataSource: undefined } };
  assert.equal(toContract(off, saved).dataSource, undefined, "disconnected");
});

test("addresses: https, no secrets, one token per host", () => {
  assert.equal(urlProblem("https://api.example.com/units?page=1"), undefined);
  assert.equal(urlProblem("http://localhost:3000/units"), undefined);
  for (const bad of ["api.example.com", "http://api.example.com", "https://me:pw@api.example.com", "https://api.example.com/?api_key=1"]) assert.ok(urlProblem(bad), bad);
  assert.equal(tokenVariable("https://api.my-client.com/v1"), "UNITS_API_TOKEN_API_MY_CLIENT_COM");
});

test("our own standard is recognised on every template's project", () => {
  for (const slug of ["uae", "maserati-island", "lumen-ridge"]) {
    const p = JSON.parse(readFileSync(new URL(`../data/projects/poc-${slug}/project.json`, import.meta.url), "utf8")) as ContractProject;
    // A unit may be drawn twice (on the building and on its floor plan); an API sends it once.
    const drawn = p.scenes.flatMap((s) => (s.hotspots ?? []).filter((h) => h.categories?.status)).map((h) => ({ id: h.unitRef ?? h.id, status: h.categories!.status, price: h.values?.price ?? null }));
    const units = [...new Map(drawn.map((u) => [u.id, u])).values()];
    const [best] = matchChoices(fromContract(p), units);
    assert.equal(best.path, "id", slug);
    assert.equal(best.matched, new Set(units.map((u) => u.id)).size, slug);
    assert.equal(suggestFields(p, apiFields(units)).status?.from, "status", slug);
  }
});

test("layout: every part is offered, and only differences are written", () => {
  assert.deepEqual(ALL_PARTS.map((p) => p.id).sort(), [...UI_COMPONENT_IDS].sort());
  assert.deepEqual(presetsFor(ALL_PARTS), Object.keys(UI_PRESETS));
  assert.deepEqual(presetsFor(ALL_PARTS.map((p) => (p.id === "filter" ? { ...p, positions: ["left"] } : p))), ["sidebar-left", "map-only"]);

  let ui: ContractUi | undefined = setPart(undefined, "components", "unitList", "visible", true);
  assert.deepEqual(ui, { components: { unitList: { visible: true } } });
  ui = setPart(ui, "mobile", "legend", "visible", false);
  assert.deepEqual(ui?.mobile, { legend: { visible: false } });
  ui = setPart(ui, "mobile", "legend", "visible", true);
  assert.equal(setPart(ui, "components", "unitList", "visible", false), undefined, "back to the standard layout");

  // A project with its whole layout written out can still change preset.
  const written: ContractUi = { preset: "sidebar-left", components: { ...DEFAULT_UI, unitList: { visible: true } } };
  const right = setPreset(written, "sidebar-right");
  assert.equal(resolveUi(right).desktop.filter.position, "right");
  assert.equal(resolveUi(right).desktop.unitList.visible, true, "what no preset decides stays");
  const saved = toContract({ ...fromContract(project), contract: { ...fromContract(project).contract, ui: right } }, project);
  assert.deepEqual(saved.ui, right);
  assert.deepEqual(validateProject(saved), []);
});
