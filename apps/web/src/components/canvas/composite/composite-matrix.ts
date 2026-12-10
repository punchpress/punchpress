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

// The geometric mean scale of a matrix's linear part.
export const getScale = (matrix: DOMMatrix) =>
  Math.sqrt(Math.abs(matrix.a * matrix.d - matrix.b * matrix.c));

// The longer of the two axis stretches; conservative for paint reach.
export const getMaxScale = (matrix: DOMMatrix) =>
  Math.max(Math.hypot(matrix.a, matrix.b), Math.hypot(matrix.c, matrix.d));
