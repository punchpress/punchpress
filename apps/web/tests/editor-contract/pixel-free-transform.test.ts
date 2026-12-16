import { expect, test } from "bun:test";
import {
  boxQuad,
  dragQuad,
  projectToSource,
} from "../../../../packages/engine/src/raster/pixel-selection/quad";

test("distort pins three corners and perspective pairs opposing offsets with projective sampling", () => {
  const q = boxQuad({ x: 10, y: 20, width: 100, height: 80 });
  const start = q.points[0];
  const point = { x: 30, y: 20 };
  const single = dragQuad(q, 0, start, { point, metaKey: true });
  expect(single.points.slice(1)).toEqual(q.points.slice(1));
  const pair = dragQuad(q, 0, start, {
    point,
    metaKey: true,
    altKey: true,
    preserveAspectRatio: true,
  });
  expect(pair.points[1]).toEqual({ x: 90, y: 20 });
  expect(dragQuad(q, 0, start, { point, cornerMode: "Perspective" })).toEqual(
    pair
  );
  expect(dragQuad(q, 0, start, { point, cornerMode: "Distort" })).toEqual(
    single
  );
  const inverse = projectToSource(pair.points);
  expect(inverse(60, 50).x).toBeCloseTo(0.5);
  expect(inverse(60, 50).y).toBeCloseTo(0.5);
});
