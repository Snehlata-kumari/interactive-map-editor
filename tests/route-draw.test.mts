import assert from "node:assert/strict";
import { test } from "node:test";
import { partialLine } from "../lib/route-draw.ts";
import type { Point } from "../lib/types.ts";

const line: Point[] = [[0, 0], [10, 0], [10, 10]];

test("a route is drawn by length, to its end", () => {
  assert.deepEqual(partialLine(line, 0.25, 1), [[0, 0], [5, 0]]);
  assert.deepEqual(partialLine(line, 0.75, 1), [[0, 0], [10, 0], [10, 5]]);
  assert.deepEqual(partialLine(line, 1, 1), line);
  // On a wide picture the first leg covers twice the ground.
  assert.deepEqual(partialLine(line, 0.5, 2), [[0, 0], [7.5, 0]]);
});
