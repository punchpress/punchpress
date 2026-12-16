import type { RasterPoint as Point, RasterRect } from "../contracts";

export type Quad = { points: Point[]; pivot: Point; angle: number };
export type CornerMode = "Scale" | "Distort" | "Perspective";
export type Drag = {
  cornerMode?: CornerMode;
  linked?: boolean;
  point: Point;
  altKey?: boolean;
  metaKey?: boolean;
  ctrlKey?: boolean;
  preserveAspectRatio?: boolean;
};

export const boxQuad = ({ x, y, width, height }: RasterRect): Quad => ({
  points: [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ],
  pivot: { x: x + width / 2, y: y + height / 2 },
  angle: 0,
});

export const handles = ({ points }: Quad) => [
  ...points,
  ...points.map((p, i) => mid(p, points[(i + 1) % 4])),
];

export const originPoints = (q: Quad) => {
  const [a, b, c, d, top, right, bottom, left] = handles(q);
  return [a, top, b, left, mid(top, bottom), right, d, bottom, c];
};

export const projectToSource = ([a, b, c, d]: Point[]) => {
  const u = sub(b, a),
    v = sub(d, a),
    w = sub(c, a);
  const det = cross(u, v);
  const s = cross(w, v) / det,
    t = cross(u, w) / det;
  return (x: number, y: number) => {
    const dx = x - a.x,
      dy = y - a.y;
    const i = (dx * v.y - dy * v.x) / det,
      j = (u.x * dy - u.y * dx) / det;
    const z = 1 - (i * (1 - t)) / s - (j * (1 - s)) / t;
    return { x: (i * (s + t - 1)) / s / z, y: (j * (s + t - 1)) / t / z };
  };
};

export const measureQuad = (q: Quad) => {
  const points = q.points.map((p) => rotate(p, -q.angle));
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y);
  const center = rotate(
    {
      x: (Math.min(...xs) + Math.max(...xs)) / 2,
      y: (Math.min(...ys) + Math.max(...ys)) / 2,
    },
    q.angle
  );
  return {
    x: center.x,
    y: center.y,
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
    angle: (q.angle * 180) / Math.PI,
  };
};

export const editQuad = (
  q: Quad,
  key: keyof ReturnType<typeof measureQuad>,
  value: number,
  linked = false
) => {
  const old = measureQuad(q);
  if (!Number.isFinite(value)) return q;
  if (key === "angle") return turn(q, ((value - old.angle) * Math.PI) / 180);
  if (key === "x" || key === "y")
    return shift(q, { x: 0, y: 0, [key]: value - old[key] });
  const factor = Math.max(1, value) / old[key];
  return scale(
    q,
    old,
    linked || key === "width" ? factor : 1,
    linked || key === "height" ? factor : 1
  );
};

export const dragQuad = (
  q: Quad,
  grip: number,
  start: Point,
  info: Drag
): Quad => {
  const { point, altKey, preserveAspectRatio: shiftKey } = info;
  const delta = sub(point, start);
  if (grip === 8) return { ...q, pivot: add(q.pivot, delta) };
  if (grip === 9)
    return shift(q, { x: Math.round(delta.x), y: Math.round(delta.y) });
  if (grip === 10) {
    const angle = (p: Point) => Math.atan2(p.y - q.pivot.y, p.x - q.pivot.x);
    const change = angle(point) - angle(start),
      step = Math.PI / 12;
    return turn(
      q,
      shiftKey ? Math.round((q.angle + change) / step) * step - q.angle : change
    );
  }
  const modified = info.metaKey || info.ctrlKey;
  const mode = modified
    ? altKey && shiftKey
      ? "Perspective"
      : "Distort"
    : (info.cornerMode ?? "Scale");
  if (grip < 4 && mode !== "Scale") {
    const points = q.points.slice();
    if (mode === "Perspective") {
      const d = rotate(delta, -q.angle);
      const horizontal = Math.abs(d.x) >= Math.abs(d.y);
      const offset = rotate(
        horizontal ? { x: d.x, y: 0 } : { x: 0, y: d.y },
        q.angle
      );
      const other = grip ^ (horizontal ? 1 : 3);
      points[other] = sub(points[other], offset);
      points[grip] = add(points[grip], offset);
    } else points[grip] = add(points[grip], delta);
    return points.every(
      (p, i) =>
        cross(sub(points[(i + 1) % 4], p), sub(points[(i + 3) % 4], p)) > 0.1
    )
      ? { ...q, points }
      : q;
  }
  const h = handles(q);
  const anchor = altKey ? q.pivot : h[grip ^ 2];
  const from = rotate(sub(h[grip], anchor), -q.angle),
    d = rotate(delta, -q.angle);
  let sx = grip === 4 || grip === 6 || !from.x ? 1 : 1 + d.x / from.x;
  let sy = grip === 5 || grip === 7 || !from.y ? 1 : 1 + d.y / from.y;
  if (grip < 4 && (info.linked ?? true) !== Boolean(shiftKey)) {
    sx = 1 + (d.x * from.x + d.y * from.y) / (from.x ** 2 + from.y ** 2 || 1);
    sy = sx;
  }
  return scale(q, anchor, Math.max(0.005, sx), Math.max(0.005, sy));
};

const add = (a: Point, b: Point) => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a: Point, b: Point) => ({ x: a.x - b.x, y: a.y - b.y });
const mid = (a: Point, b: Point) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});
const cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x;
const rotate = (p: Point, a: number) => ({
  x: p.x * Math.cos(a) - p.y * Math.sin(a),
  y: p.x * Math.sin(a) + p.y * Math.cos(a),
});
const map = (q: Quad, fn: (p: Point) => Point) => ({
  ...q,
  pivot: fn(q.pivot),
  points: q.points.map(fn),
});
const shift = (q: Quad, d: Point) => map(q, (p) => add(p, d));
const turn = (q: Quad, a: number) => ({
  ...map(q, (p) => add(q.pivot, rotate(sub(p, q.pivot), a))),
  angle: q.angle + a,
});
const scale = (q: Quad, anchor: Point, x: number, y: number) =>
  map(q, (p) => {
    const v = rotate(sub(p, anchor), -q.angle);
    return add(anchor, rotate({ x: v.x * x, y: v.y * y }, q.angle));
  });

export const nearestGrip = (points: Point[], point: Point, zoom: number) => {
  let grip = -1;
  let nearest = 8;
  for (const [i, p] of points.entries()) {
    const distance = Math.hypot(point.x - p.x, point.y - p.y) * zoom;
    if (distance < nearest) {
      grip = i;
      nearest = distance;
    }
  }
  return grip;
};
