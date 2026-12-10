// SVG affine `matrix(a b c d e f)`: x' = a x + c y + e, y' = b x + d y + f.
export type Matrix = readonly [number, number, number, number, number, number];

export interface Point {
  x: number;
  y: number;
}

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

export const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

export const translate = (x: number, y: number): Matrix => [1, 0, 0, 1, x, y];

export const scale = (x: number, y = x): Matrix => [x, 0, 0, y, 0, 0];

export const applyMatrix = (m: Matrix, { x, y }: Point): Point => ({
  x: m[0] * x + m[2] * y + m[4],
  y: m[1] * x + m[3] * y + m[5],
});

const TRANSFORM_PATTERN =
  /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;
const NUMBER_SEPARATOR = /[\s,]+/;
const DEGREES = Math.PI / 180;

export const rotate = (degrees: number, cx = 0, cy = 0): Matrix => {
  const cos = Math.cos(degrees * DEGREES);
  const sin = Math.sin(degrees * DEGREES);
  const rotation: Matrix = [cos, sin, -sin, cos, 0, 0];

  return multiply(multiply(translate(cx, cy), rotation), translate(-cx, -cy));
};

const TRANSFORM_FUNCTIONS: Record<string, (args: number[]) => Matrix> = {
  matrix: ([a = 1, b = 0, c = 0, d = 1, e = 0, f = 0]) => [a, b, c, d, e, f],
  rotate: ([angle = 0, cx = 0, cy = 0]) => rotate(angle, cx, cy),
  scale: ([x = 1, y = x]) => scale(x, y),
  skewX: ([angle = 0]) => [1, 0, Math.tan(angle * DEGREES), 1, 0, 0],
  skewY: ([angle = 0]) => [1, Math.tan(angle * DEGREES), 0, 1, 0, 0],
  translate: ([x = 0, y = 0]) => translate(x, y),
};

export const parseTransform = (value: string | null): Matrix => {
  let matrix = IDENTITY;

  for (const [, name, rawArgs] of (value ?? "").matchAll(TRANSFORM_PATTERN)) {
    const args = rawArgs
      .trim()
      .split(NUMBER_SEPARATOR)
      .filter(Boolean)
      .map(Number);

    if (args.every(Number.isFinite)) {
      matrix = multiply(matrix, TRANSFORM_FUNCTIONS[name](args));
    }
  }

  return matrix;
};

interface DecomposedMatrix {
  // Degrees, clockwise in y-down space like SVG `rotate()`.
  rotation: number;
  scaleX: number;
  scaleY: number;
  skewed: boolean;
}

// Rotation, then scale. A mirrored matrix carries its flip on X so scaleY
// stays positive; any shear is dropped and flagged.
export const decompose = ([a, b, c, d]: Matrix): DecomposedMatrix => {
  const scaleX = Math.hypot(a, b) || 1;
  const determinant = a * d - b * c;
  const scaleY = determinant / scaleX;
  const shear = (a * c + b * d) / scaleX;
  let rotation = Math.atan2(b, a) / DEGREES;

  if (scaleY >= 0) {
    return {
      rotation: normalizeDegrees(rotation),
      scaleX,
      scaleY,
      skewed: Math.abs(shear) > 1e-6 * scaleX,
    };
  }

  rotation += 180;

  return {
    rotation: normalizeDegrees(rotation),
    scaleX: -scaleX,
    scaleY: -scaleY,
    skewed: Math.abs(shear) > 1e-6 * scaleX,
  };
};

// A matrix that collapses the plane to a line or point (`scale(0)`).
export const isSingular = ([a, b, c, d]: Matrix) =>
  !(Math.abs(a * d - b * c) > 1e-12);

export const getMeanScale = ([a, b, c, d]: Matrix) => {
  return Math.sqrt(Math.abs(a * d - b * c));
};

const normalizeDegrees = (degrees: number) => {
  const wrapped = ((((degrees + 180) % 360) + 360) % 360) - 180;
  const rounded = Math.round(wrapped * 1000) / 1000;

  return rounded === -180 ? 180 : rounded + 0;
};
