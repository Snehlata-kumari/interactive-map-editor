import assert from "node:assert/strict";
import { test } from "node:test";
import { inOrder } from "../lib/server/backup.ts";

test("rows are restored after the rows they point at", () => {
  const order = inOrder(["assets", "projects", "user"], [{ from: "assets", to: "projects" }, { from: "projects", to: "user" }, { from: "assets", to: "user" }]);
  assert.deepEqual(order, ["user", "projects", "assets"]);
});

test("tables that point at each other are reported, not looped over", () => {
  assert.throws(() => inOrder(["a", "b"], [{ from: "a", to: "b" }, { from: "b", to: "a" }]), /point at each other/);
});
