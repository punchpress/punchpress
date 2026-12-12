export const toDomMatrix = ({
  a,
  b,
  c,
  d,
  e,
  f,
}: {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}) => new DOMMatrix([a, b, c, d, e, f]);

export const getScale = (matrix: DOMMatrix) =>
  Math.sqrt(Math.abs(matrix.a * matrix.d - matrix.b * matrix.c));

export const getMaxScale = (matrix: DOMMatrix) =>
  Math.max(Math.hypot(matrix.a, matrix.b), Math.hypot(matrix.c, matrix.d));
