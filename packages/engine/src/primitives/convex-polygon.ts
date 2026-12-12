type Point = { x: number; y: number };

const comparePointPosition = (left: Point, right: Point) => {
  if (left.x !== right.x) {
    return left.x - right.x;
  }

  return left.y - right.y;
};

const getCrossProduct = (origin: Point, left: Point, right: Point) => {
  return (
    (left.x - origin.x) * (right.y - origin.y) -
    (left.y - origin.y) * (right.x - origin.x)
  );
};

export const getConvexHull = (points: readonly Point[]) => {
  if (points.length <= 1) {
    return [...points];
  }

  const sortedPoints = [...points].sort(comparePointPosition);
  const lowerHull: Point[] = [];

  for (const point of sortedPoints) {
    while (lowerHull.length >= 2) {
      const left = lowerHull.at(-2);
      const right = lowerHull.at(-1);

      if (!(left && right && getCrossProduct(left, right, point) <= 0)) {
        break;
      }

      lowerHull.pop();
    }

    lowerHull.push(point);
  }

  const upperHull: Point[] = [];

  for (const point of [...sortedPoints].reverse()) {
    while (upperHull.length >= 2) {
      const left = upperHull.at(-2);
      const right = upperHull.at(-1);

      if (!(left && right && getCrossProduct(left, right, point) <= 0)) {
        break;
      }

      upperHull.pop();
    }

    upperHull.push(point);
  }

  lowerHull.pop();
  upperHull.pop();

  return [...lowerHull, ...upperHull];
};

// Separating-axis test for two convex polygons given as hull points: they
// overlap unless some edge normal of either one separates them. Touching
// edges do not count as overlap.
export const convexPolygonsOverlap = (
  left: readonly Point[],
  right: readonly Point[]
) => {
  if (left.length === 0 || right.length === 0) {
    return false;
  }

  for (const polygon of [left, right]) {
    for (let index = 0; index < polygon.length; index += 1) {
      const start = polygon[index];
      const end = polygon[(index + 1) % polygon.length];
      const axis = { x: start.y - end.y, y: end.x - start.x };

      if (axis.x === 0 && axis.y === 0) {
        continue;
      }

      const [leftMin, leftMax] = project(left, axis);
      const [rightMin, rightMax] = project(right, axis);

      if (leftMax <= rightMin || rightMax <= leftMin) {
        return false;
      }
    }
  }

  return true;
};

const project = (polygon: readonly Point[], axis: Point) => {
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;

  for (const point of polygon) {
    const value = point.x * axis.x + point.y * axis.y;
    min = Math.min(min, value);
    max = Math.max(max, value);
  }

  return [min, max];
};
