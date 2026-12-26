import assert from "node:assert/strict";
import { test } from "node:test";
import type { ContractProject } from "../contract/schema.ts";
import { validateProject } from "../contract/validate.ts";
import { applyUnitData, isPrivateAddress, listUnits, planUnitSheet } from "../lib/unit-data.ts";

const points: [number, number][] = [[1, 1], [2, 1], [2, 2]];
const project: ContractProject = {
  name: "P",
  rootScene: "s",
  categories: { status: { label: "Status", options: [{ value: "available", label: "Available" }, { value: "sold", label: "Sold" }] } },
  values: { price: { label: "Price", prefix: "AED" } },
  scenes: [
    {
      id: "s",
      title: "Plan",
      image: "/a.webp",
      hotspots: [
        { id: "v-1", label: "V1", points, categories: { status: "available" }, values: { price: 100, area: 5 } },
        { id: "v-2", label: "V2", points, unitRef: "C-2", info: { rows: [{ label: "Status", value: "Available" }] } },
        { id: "gate", label: "Gate", points, link: "s" },
      ],
    },
  ],
};
const hotspots = (p: ContractProject) => p.scenes[0].hotspots!;

test("units are the outlines with data, not the ones that only lead somewhere", () => {
  assert.deepEqual(listUnits(project).map((u) => [u.id, u.status, u.price]), [["v-1", "Available", 100], ["C-2", undefined, undefined]]);
});

test("unit data goes over the project, by id or the client's reference, and leaves it unchanged", () => {
  const out = applyUnitData(project, new Map([["v-1", { status: "Sold", price: 90 }], ["C-2", { status: "Booked", area: 7, extra: { View: "Park" } }]]));
  assert.deepEqual(hotspots(out)[0].categories, { status: "sold" });
  assert.deepEqual(hotspots(out)[0].values, { price: 90, area: 5 });
  // A status the project didn't have is added as an option.
  assert.equal(hotspots(out)[1].categories!.status, "booked");
  assert.ok(out.categories!.status.options.some((o) => o.label === "Booked" && o.color));
  assert.deepEqual(hotspots(out)[1].info!.rows, [{ label: "Status", value: "Booked" }, { label: "View", value: "Park" }]);
  assert.equal(out.values!.area.unit, "m²");
  assert.deepEqual(validateProject(out).filter((i) => i.severity === "error"), []);
  assert.deepEqual(hotspots(project)[0].categories, { status: "available" });
  assert.equal(project.categories!.status.options.length, 2);
  assert.equal(applyUnitData(project, new Map()), project);
});

test("what the client's settings hold back stays held back", () => {
  const held: ContractProject = { ...project, dataSource: { units: { url: "https://api.example.com/u", matchBy: "id", fields: { price: { from: "price", showWhen: { status: ["available"] } } } } } };
  const out = applyUnitData(held, new Map([["v-1", { status: "Sold", price: 90 }]]));
  assert.equal(hotspots(out)[0].values!.price, undefined);
});

test("a sheet changes only its filled cells, and says what it couldn't use", () => {
  const plan = planUnitSheet(["Unit", "Status", "Price", "Remarks"], [["V1", "sold", "AED 1,200", "secret"], ["c-2", "", "", ""], ["V9", "Sold", "", ""], ["v1", "Sold", "", ""]], project);
  assert.deepEqual(plan.changes, [{ id: "v-1", status: "Sold", price: 1200 }]);
  assert.deepEqual(plan.unknown, ["V9"]);
  assert.deepEqual(plan.ignored, ["Remarks"]);
  assert.deepEqual(plan.problems, ["“v1” is in the sheet more than once (the first is used)"]);
  const bad = planUnitSheet(["Plot", "Status", "Price"], [["C-2", "Gone", "abc"]], project);
  assert.deepEqual([bad.changes, bad.problems.length], [[], 2]);
  assert.match(planUnitSheet(["Name"], [], project).problems[0], /names the unit/);
});

test("private and local addresses are refused", () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1"]) assert.ok(isPrivateAddress(ip), ip);
  for (const ip of ["8.8.8.8", "172.32.0.1", "2606:4700::1111"]) assert.ok(!isPrivateAddress(ip), ip);
});
