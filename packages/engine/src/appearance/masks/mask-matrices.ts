import type { Matrix } from "./mask-plan";

export const translation = (x: number, y: number): Matrix => ({
  a: 1,
  b: 0,
  c: 0,
  d: 1,
  e: x,
  f: y,
});

export const isWholePixelShift = (matrix: Matrix) =>
  matrix.a === 1 &&
  matrix.b === 0 &&
  matrix.c === 0 &&
  matrix.d === 1 &&
  Number.isInteger(matrix.e) &&
  Number.isInteger(matrix.f);

export const scaleAbout = (
  point: { x: number; y: number },
  scale: number
): Matrix => ({
  a: scale,
  b: 0,
  c: 0,
  d: scale,
  e: point.x * (1 - scale),
  f: point.y * (1 - scale),
});

export const rotateAbout = (
  point: { x: number; y: number },
  degrees: number
): Matrix => {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);

  return {
    a: cos,
    b: sin,
    c: -sin,
    d: cos,
    e: point.x - (cos * point.x - sin * point.y),
    f: point.y - (sin * point.x + cos * point.y),
  };
};

export const flipAbout = (
  point: { x: number; y: number },
  axis: "horizontal" | "vertical"
): Matrix =>
  axis === "horizontal"
    ? { a: -1, b: 0, c: 0, d: 1, e: point.x * 2, f: 0 }
    : { a: 1, b: 0, c: 0, d: -1, e: 0, f: point.y * 2 };
