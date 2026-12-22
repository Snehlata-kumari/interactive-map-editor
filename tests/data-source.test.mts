/** Contract 1.2: the editor keeps a project's API settings and unit
 *  references, which it has no screen for yet. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { validateProject } from "../contract/validate.ts";
import { readUnits } from "../contract/units.ts";
import type { ContractProject } from "../contract/schema.ts";
import { fromContract, toContract } from "../lib/contract-adapter.ts";

const project: ContractProject = {
  schemaVersion: "1.2.0",
  name: "Test",
  rootScene: "map",
  categories: { status: { label: "Status", options: [{ value: "available", label: "Available", color: "#00aa00" }, { value: "sold", label: "Sold", color: "#aa0000" }] } },
  values: { price: { label: "Price" } },
  dataSource: { units: { list: "units", matchBy: "label", fields: { status: { from: "state" }, price: { from: "price", showWhen: { status: ["available"] } } } } },
  scenes: [
    {
      id: "map", title: "Map", image: "/a.webp", size: [100, 100], colorBy: "status",
      hotspots: [
        { id: "h1", unitRef: "A-1", points: [[0, 0], [10, 0], [10, 10]], categories: { status: "available" } },
        { id: "h2", unitRef: "A-2", points: [[20, 0], [30, 0], [30, 10]], categories: { status: "sold" } },
      ],
      details: { title: "A-1", unitRef: "A-1", image: "/b.webp" },
    },
  ],
};

test("an unchanged save keeps dataSource and unitRef", () => {
  assert.deepEqual(validateProject(project), []);
  assert.deepEqual(toContract(fromContract(project), project), project);
});

test("moving an outline keeps its unitRef, so it stays live", () => {
  const edited = fromContract(project);
  edited.scenes[0].shapes[0].points[0] = [1, 1];
  const saved = toContract(edited, project);
  assert.deepEqual(saved.scenes[0].hotspots![0].points[0], [1, 1]);
  assert.equal(saved.scenes[0].hotspots![0].unitRef, "A-1");
  assert.deepEqual(saved.dataSource, project.dataSource);
  const { units, report } = readUnits(saved, saved.dataSource!.units!, [{ label: "A-1", state: "Sold", price: 5 }]);
  assert.deepEqual(units, [{ id: "A-1", categories: { status: "sold" }, values: {}, hide: ["price"] }]);
  assert.deepEqual(report.missing, ["A-2"]);
});
