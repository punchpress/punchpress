import { parseColor } from "@punchpress/punch-schema";

export const isTransparentArtboardBackground = (background: unknown) => {
  const parsed = parseColor(background);

  return !parsed || parsed.opacity === 0;
};
