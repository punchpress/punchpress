import type { DesktopVectorizeOptions } from "@punchpress/desktop-ipc";

export const vectorizerUrl = (options: DesktopVectorizeOptions) => {
  const { finish = "print", dotSpacing, dotAngle } = options;
  const url = new URL("https://api.punchpress.app/v1/vectorize");
  const params = url.searchParams;
  for (const field of [
    "mode",
    "detail",
    "background",
    "colors",
    "threshold",
  ] as const) {
    const value = options[field];
    if (value !== undefined) params.set(field, String(value));
  }
  if (finish !== "preserve") params.set("finish", finish);
  if (finish === "halftone") {
    if (dotSpacing !== undefined) {
      if (!Number.isInteger(dotSpacing) || dotSpacing < 2 || dotSpacing > 64)
        return null;
      params.set("dotSpacing", String(dotSpacing));
    }
    if (dotAngle !== undefined) {
      if (!Number.isFinite(dotAngle) || dotAngle < 0 || dotAngle > 90)
        return null;
      params.set("dotAngle", String(dotAngle));
    }
  }
  return url;
};
