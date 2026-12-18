import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { boundingBox, centroid, pointInPolygon, round2, segmentDistance, simplify, simplifyClosed, toSvgPoints } from "../lib/geometry.ts";
import type { Point } from "../lib/types.ts";

const square: Point[] = [[10, 10], [30, 10], [30, 30], [10, 30]];
const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} is not ${b}`);

describe("centroid", () => {
  it("is the middle of a square", () => assert.deepEqual(centroid(square), [20, 20]));
  it("does not depend on which way round the points go", () => assert.deepEqual(centroid([...square].reverse()), [20, 20]));
  it("is area-weighted, not the average of the corners", () => {
    // An L-shape: the centre is pulled towards the two arms, not the average of the corners.
    const l: Point[] = [[0, 0], [10, 0], [10, 2], [2, 2], [2, 10], [0, 10]];
    const [x, y] = centroid(l);
    near(x, y); // symmetric about the diagonal
    assert.ok(x < 5 && x > 2, `x = ${x}`);
  });
  it("falls back to the average for a line, a pin and a flat shape", () => {
    assert.deepEqual(centroid([[0, 0], [10, 10]]), [5, 5]);
    assert.deepEqual(centroid([[4, 6]]), [4, 6]);
    assert.deepEqual(centroid([[0, 0], [5, 5], [10, 10]]), [5, 5]);
  });
  it("is the middle of the image when there are no points", () => assert.deepEqual(centroid([]), [50, 50]));
});

describe("boundingBox", () => {
  it("measures the extent", () => assert.deepEqual(boundingBox(square), { minX: 10, minY: 10, maxX: 30, maxY: 30, width: 20, height: 20 }));
  it("works for one point", () => assert.deepEqual(boundingBox([[3, 4]]), { minX: 3, minY: 4, maxX: 3, maxY: 4, width: 0, height: 0 }));
});

describe("segmentDistance", () => {
  it("is the perpendicular distance inside the segment", () => {
    const r = segmentDistance([5, 3], [0, 0], [10, 0]);
    assert.equal(r.dist, 3);
    assert.deepEqual(r.point, [5, 0]);
  });
  it("is the distance to the nearer end beyond the segment", () => {
    const r = segmentDistance([13, 4], [0, 0], [10, 0]);
    assert.equal(r.dist, 5);
    assert.deepEqual(r.point, [10, 0]);
  });
  it("copes with a segment that is a single point", () => assert.equal(segmentDistance([3, 4], [0, 0], [0, 0]).dist, 5));
});

describe("pointInPolygon", () => {
  it("separates inside from outside", () => {
    assert.equal(pointInPolygon([20, 20], square), true);
    assert.equal(pointInPolygon([5, 20], square), false);
    assert.equal(pointInPolygon([20, 35], square), false);
  });
  it("handles a concave shape", () => {
    const u: Point[] = [[0, 0], [10, 0], [10, 10], [7, 10], [7, 3], [3, 3], [3, 10], [0, 10]];
    assert.equal(pointInPolygon([5, 5], u), false); // in the notch
    assert.equal(pointInPolygon([1, 5], u), true);
  });
  it("is false with no polygon", () => assert.equal(pointInPolygon([1, 1], []), false));
});

describe("simplify", () => {
  const staircase: Point[] = [[0, 0], [1, 0.01], [2, -0.01], [3, 0.02], [4, 0]];
  it("drops points that sit on the line within epsilon", () => assert.deepEqual(simplify(staircase, 0.1), [[0, 0], [4, 0]]));
  it("keeps a real corner", () => assert.deepEqual(simplify([[0, 0], [5, 5], [10, 0]], 0.1), [[0, 0], [5, 5], [10, 0]]));
  it("leaves two points alone", () => assert.deepEqual(simplify([[0, 0], [1, 1]], 5), [[0, 0], [1, 1]]));
});

describe("simplifyClosed", () => {
  it("keeps a square's corners whatever point the ring starts on", () => {
    // A square with extra points along each side.
    const ring: Point[] = [[0, 0], [5, 0], [10, 0], [10, 5], [10, 10], [5, 10], [0, 10], [0, 5]];
    const out = simplifyClosed(ring, 0.1);
    for (const corner of [[0, 0], [10, 0], [10, 10], [0, 10]]) assert.ok(out.some(([x, y]) => x === corner[0] && y === corner[1]), `lost ${corner}`);
    assert.ok(out.length <= 5, `${out.length} points left`);
    // Same ring started elsewhere gives the same corners.
    const turned = [...ring.slice(3), ...ring.slice(0, 3)];
    for (const corner of [[0, 0], [10, 0], [10, 10], [0, 10]]) assert.ok(simplifyClosed(turned, 0.1).some(([x, y]) => x === corner[0] && y === corner[1]));
  });
  it("leaves a triangle alone", () => assert.deepEqual(simplifyClosed([[0, 0], [5, 0], [0, 5]], 1), [[0, 0], [5, 0], [0, 5]]));
});

describe("small helpers", () => {
  it("round2 keeps two decimals", () => assert.equal(round2(1.23456), 1.23));
  it("toSvgPoints writes an SVG points attribute", () => assert.equal(toSvgPoints([[1, 2], [3.5, 4]]), "1,2 3.5,4"));
});
