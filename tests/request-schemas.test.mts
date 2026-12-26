import assert from "node:assert/strict";
import { test } from "node:test";
import { DRAFT } from "../lib/request-schemas.ts";

const draft = {
  id: "draft-1",
  template: { id: "towers", version: "1.0.0" },
  created: "2026-01-01T00:00:00.000Z",
  updated: "2026-01-01T00:00:00.000Z",
  values: { name: "Marina", parking: 2, open: true, tags: ["a"], facts: [{ label: "Floors", value: "9" }], blank: null },
  entities: [{ id: "u1", type: "unit", label: "101", categories: { type: "2br" }, values: { area: 90 }, use: { plan: "res-1" } }],
  files: [],
  use: { plan: [{ resource: "res-1", when: { type: "2br" } }] },
};
const passes = (value: unknown) => DRAFT.isValidSync(value, { strict: true });

test("a draft as the form saves it is accepted", () => {
  assert.equal(passes(draft), true);
});

test("a malformed field is refused when saved, not later", () => {
  const unit = draft.entities[0];
  const bad: object[] = [
    { use: [] },
    { use: { plan: 5 } },
    { use: { plan: [{ when: {} }] } },
    { values: [] },
    { values: { name: { nested: true } } },
    { entities: [{ ...unit, use: ["res-1"] }] },
    { entities: [{ ...unit, categories: { type: 2 } }] },
    { entities: [{ ...unit, values: { area: "90" } }] },
    { labels: "tag" },
  ];
  for (const change of bad) assert.equal(passes({ ...draft, ...change }), false, JSON.stringify(change));
});
