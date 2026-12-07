import { parseColor } from "@punchpress/punch-schema";

// A missing, `transparent`, or zero-alpha background exports with
// transparency, so the canvas shows a checkerboard behind it.
export const isTransparentArtboardBackground = (background: unknown) => {
  const parsed = parseColor(background);

  return !parsed || parsed.opacity === 0;
};
