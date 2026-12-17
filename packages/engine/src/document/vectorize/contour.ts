import type {
  VectorSegmentDocument,
  VectorContourDocument,
} from "@punchpress/punch-schema";
import type { Point } from "../../nodes";

type Command =
  | [number, number]
  | [number, number, number, number, number, number];
type Stop = { color: string; offset: number };
export interface TraceInk {
  color: string;
  loops: Command[][];
  opacity?: number;
  gradient?: { stops: Stop[] } & (
    | { kind: "linear"; x1: number; x2: number; y1: number; y2: number }
    | { kind: "radial"; cx: number; cy: number; rx: number; ry: number }
  );
}

export interface TraceArtwork {
  width: number;
  height: number;
  layers: TraceInk[];
}

const anchor = (point: Point): VectorSegmentDocument => ({
  point,
  pointType: "corner",
  handleIn: { x: 0, y: 0 },
  handleOut: { x: 0, y: 0 },
});

const delta = (a: Point, b: Point) => ({ x: a.x - b.x, y: a.y - b.y });
const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
const zero = (p: Point) => p.x === 0 && p.y === 0;
const straight = (segment: VectorSegmentDocument) =>
  zero(segment.handleIn) && zero(segment.handleOut);
const between = (a: Point, b: Point, c: Point) => {
  const u = delta(b, a);
  const v = delta(c, b);
  return u.x * v.y === u.y * v.x && u.x * v.x + u.y * v.y > 0;
};

const simplify = (points: VectorSegmentDocument[]) =>
  points.filter((item, index) => {
    const previous = points.at(index - 1)!;
    const next = points[(index + 1) % points.length];
    if (straight(item) && zero(previous.handleOut) && zero(next.handleIn)) {
      return !between(previous.point, item.point, next.point);
    }
    const { handleIn: a, handleOut: b } = item;
    const dot = a.x * b.x + a.y * b.y;
    if (dot < 0 && Math.abs(a.x * b.y - a.y * b.x) <= -dot * 1e-6)
      item.pointType = "smooth";
    return true;
  });

export const traceContour = (
  commands: Command[]
): VectorContourDocument | null => {
  const first = commands[0];
  if (first?.length !== 2) return null;
  const start = anchor({ x: first[0], y: first[1] });
  const points = [start];
  for (let i = 1; i < commands.length; i++) {
    const command = commands[i];
    const end = {
      x: command.at(-2)!,
      y: command.at(-1)!,
    };
    const previous = points.at(-1)!;
    const closing = i === commands.length - 1 && same(end, start.point);
    if (command.length === 2 && same(end, previous.point)) continue;
    const current = closing ? start : anchor(end);
    if (command.length === 6) {
      previous.handleOut = delta(
        { x: command[0], y: command[1] },
        previous.point
      );
      current.handleIn = delta({ x: command[2], y: command[3] }, end);
    }
    if (!closing) points.push(current);
  }
  const segments = simplify(points);
  return segments.length > 1 ? { closed: true, segments } : null;
};

export const rectangle = (segments: VectorSegmentDocument[]) => {
  if (segments.length !== 4 || !segments.every(straight)) return null;
  const [a, b, c, d] = segments.map((s) => s.point);
  if (!(
    (a.x === b.x && b.y === c.y && c.x === d.x && d.y === a.y) ||
    (a.y === b.y && b.x === c.x && c.y === d.y && d.x === a.x)
  ))
    return null;
  const width = Math.abs(c.x - a.x);
  const height = Math.abs(c.y - a.y);
  return width && height
    ? { width, height, x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 }
    : null;
};

export const ellipse = (segments: VectorSegmentDocument[]) => {
  if (segments.length !== 4) return null;
  const [a, b, c, d] = segments.map((s) => s.point);
  const x = (a.x + c.x) / 2,
    y = (a.y + c.y) / 2;
  const rx = Math.max(Math.abs(a.x - x), Math.abs(b.x - x));
  const ry = Math.max(Math.abs(a.y - y), Math.abs(b.y - y));
  if (
    !rx ||
    !ry ||
    Math.abs((b.x + d.x) / 2 - x) > 1e-6 ||
    Math.abs((b.y + d.y) / 2 - y) > 1e-6
  )
    return null;
  const k = 0.552_284_749_830_793_6;
  for (const [i, { point, handleIn, handleOut }] of segments.entries()) {
    if (Math.abs(point.x - x) > 1e-6 && Math.abs(point.y - y) > 1e-6)
      return null;
    const next = segments[(i + 1) % 4].point;
    const dx = (next.x - x) * k,
      dy = (next.y - y) * k;
    if (
      Math.abs((point.x - x) * (next.x - x) + (point.y - y) * (next.y - y)) >
        1e-6 ||
      Math.hypot(handleOut.x - dx, handleOut.y - dy) > 1e-6 ||
      Math.hypot(handleIn.x + dx, handleIn.y + dy) > 1e-6
    )
      return null;
  }
  return { x, y, width: 2 * rx, height: 2 * ry };
};
