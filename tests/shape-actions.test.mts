import assert from "node:assert/strict";
import { test } from "node:test";
import { arrangePins } from "../lib/arrange.ts";
import { copyShapes, pasteShapes } from "../lib/clipboard.ts";
import { fromContract, toContract } from "../lib/contract-adapter.ts";
import { modeRoute, newRoute, returnRoute, suggestRoute, widthFrom, isRoute } from "../lib/routes.ts";
import type { Project, Scene, Shape } from "../lib/types.ts";

const pin = (id: string, x: number, y: number): Shape => ({ id, label: id, kind: "pin", points: [[x, y]] });
const scene = (id: string, shapes: Shape[]): Scene => ({ id, title: id, image: "/a.webp", width: 2000, height: 1000, shapes });
const ids = () => {
  const used = new Set<string>();
  return (preferred = "new") => {
    let id = preferred;
    for (let n = 2; used.has(id); n++) id = `${preferred}-${n}`;
    used.add(id);
    return id;
  };
};

test("copying two places takes the route between them; a paste elsewhere keeps positions and ids", () => {
  const a = pin("a", 10, 10), b = pin("b", 30, 10);
  const source = scene("one", [a, b]);
  source.shapes.push(newRoute(source, a, b));
  const clip = copyShapes(source, ["a", "b"])!;
  assert.equal(clip.shapes.length, 3);
  const { shapes, skipped } = pasteShapes(scene("two", []), clip, ids());
  assert.equal(skipped, 0);
  assert.deepEqual(shapes.map((s) => s.id), ["a", "b", "a-to-b"]);
  assert.deepEqual(shapes[0].points, [[10, 10]]);
});

test("a paste onto a spot centres the copy there, and a route without its places is left out", () => {
  const a = pin("a", 10, 10), b = pin("b", 30, 10);
  const source = scene("one", [a, b]);
  source.shapes.push(newRoute(source, a, b));
  const at = pasteShapes(source, copyShapes(source, ["a"])!, ids(), [50, 60]);
  assert.deepEqual(at.shapes[0].points, [[50, 60]]);
  const alone = pasteShapes(scene("two", []), copyShapes(source, ["a-to-b"])!, ids());
  assert.equal(alone.skipped, 1);
  assert.equal(alone.shapes.length, 0);
});

test("scale from a known line gives a route its distance and time", () => {
  const s = scene("one", []);
  const widthMetres = widthFrom(s, [[0, 50], [50, 50]], 1000);
  assert.equal(widthMetres, 2000);
  assert.deepEqual(suggestRoute({ ...s, widthMetres }, [[0, 0], [0, 100]], "walk"), { distance: 1, minutes: 12 });
  assert.equal(suggestRoute(s, [[0, 0], [10, 0]]), undefined);
});

test("return and walking versions are made once", () => {
  const a = pin("a", 10, 10), b = pin("b", 30, 10);
  const s = scene("one", [a, b]);
  const route = newRoute(s, a, b, { distance: 2, minutes: 5 });
  assert.ok(isRoute(route));
  s.shapes.push(route);
  const back = returnRoute(s, route)!;
  assert.deepEqual([back.route!.from, back.route!.to, back.points[0]], ["b", "a", [30, 10]]);
  const walk = modeRoute(s, route)!;
  assert.deepEqual(walk.route, { from: "a", to: "b", mode: "walk", distance: 2 });
  s.shapes.push(back, walk);
  assert.equal(returnRoute(s, route), undefined);
  assert.equal(modeRoute(s, route), undefined);
});

test("pins line up and space out; a locked one stays", () => {
  const shapes = [pin("a", 10, 10), pin("b", 12, 30), { ...pin("c", 50, 50), locked: true }];
  assert.deepEqual(arrangePins(shapes, "left"), { b: [[10, 30]] });
  assert.deepEqual(arrangePins(shapes, "spread-x"), { b: [[30, 30]] });
});

test("the lock and the map scale survive the POC format", () => {
  const project: Project = { title: "t", startScene: "one", categories: [], scenes: [{ ...scene("one", [{ ...pin("a", 1, 1), locked: true }]), widthMetres: 500 }] };
  const back = fromContract(toContract(project));
  assert.equal(back.scenes[0].widthMetres, 500);
  assert.equal(back.scenes[0].shapes[0].locked, true);
});
