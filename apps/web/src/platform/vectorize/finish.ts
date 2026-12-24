import type { Vectorization, VectorizeOptions } from "@punchpress/vectorizer";

export const traceOptions = (options: VectorizeOptions): VectorizeOptions => {
  const { finish = "print", dotSpacing, dotAngle, ...trace } = options;
  if (trace.mode === "ink" || trace.mode === "flat") {
    return { ...trace, finish: "print" };
  }
  return finish === "halftone"
    ? { ...trace, finish, dotSpacing, dotAngle }
    : { ...trace, finish };
};

export const needsFlatPalette = (art: Vectorization) =>
  art.layers.some(
    ({ gradient }) =>
      gradient && (gradient.kind === "radial" || gradient.stops.length > 8)
  );
