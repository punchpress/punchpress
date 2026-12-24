export interface Findings {
  lines: string[];
  title: string;
}

type Fields = Record<string, unknown>;

const isFields = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null;

const unreadable = () =>
  new Error("The service sent a result this version can’t read.");

const numberAt = (fields: Fields, key: string) => {
  const value = fields[key];
  if (typeof value !== "number" || !Number.isFinite(value)) throw unreadable();
  return value;
};

const countAt = (result: Fields, key: string) => {
  const map = isFields(result.maps) ? result.maps[key] : null;
  if (!isFields(map)) throw unreadable();
  return numberAt(map, "count");
};

const count = (value: number, one: string, many = `${one}s`) =>
  `${value.toLocaleString("en-US")} ${value === 1 ? one : many}`;

const share = (part: number, whole: number) => {
  const percent = whole > 0 ? (part / whole) * 100 : 0;
  if (percent > 0 && percent < 0.1) return "under 0.1%";
  if (percent < 100 && percent > 99.9) return "over 99.9%";
  return `${Number(percent.toFixed(1))}%`;
};

const inkSize = (result: Fields, width: number, height: number) => {
  const ink = isFields(result.support) ? result.support["0"] : null;
  const bounds = isFields(ink) ? ink.bounds : null;
  if (!Array.isArray(bounds) || bounds.length !== 4) return [];
  const [left, top, right, bottom] = bounds.map(Number);
  return right - left < width || bottom - top < height
    ? [`The artwork fits in ${right - left} × ${bottom - top} px.`]
    : [];
};

const describeImage = (result: Fields, width: number, height: number) => {
  const total = width * height;
  if (numberAt(result, "transparentPixels") === 0)
    return ["Every pixel is solid, so there is no transparent background."];
  const coverage = numberAt(result, "coverage");
  if (coverage === 0) return ["The image is completely transparent."];
  const partial = countAt(result, "partial");
  const pieces = numberAt(result, "components");
  const holes = numberAt(result, "holes");
  const specks = countAt(result, "isolated");
  return [
    `Artwork covers ${share(coverage * total, total)} of the image.`,
    ...inkSize(result, width, height),
    partial
      ? `${count(partial, "pixel")} (${share(partial, total)}) partly see-through, as in soft edges, glows and shadows.`
      : "Every pixel is either solid or clear, with no soft edges.",
    `${count(pieces, "separate piece")} and ${count(holes, "enclosed clear area")}.`,
    ...(specks ? [`${count(specks, "single-pixel speck")}.`] : []),
  ];
};

const describeChanges = (result: Fields) => {
  const changed = numberAt(result, "count");
  const total = numberAt(result, "examined");
  if (changed === 0) return ["The two images are identical."];
  const lost = countAt(result, "lost");
  const extra = countAt(result, "extra");
  const recolored = countAt(result, "rgb");
  const filled = numberAt(result, "closed");
  return [
    `${share(changed, total)} of the image changed.`,
    ...(lost
      ? [`${count(lost, "pixel")} (${share(lost, total)}) became clearer.`]
      : []),
    ...(extra
      ? [`${count(extra, "pixel")} (${share(extra, total)}) became more solid.`]
      : []),
    recolored
      ? `${count(recolored, "pixel")} (${share(recolored, total)}) changed color but not opacity.`
      : "Everything that kept its opacity kept its color.",
    ...(filled ? [`${count(filled, "clear gap")} filled in.`] : []),
  ];
};

export const describeAnalysis = (reply: unknown): Findings => {
  if (!(isFields(reply) && isFields(reply.result))) throw unreadable();
  const { kind, result } = reply;
  if (kind === "inspect")
    return {
      lines: describeImage(
        result,
        numberAt(reply, "width"),
        numberAt(reply, "height")
      ),
      title: "In this image",
    };
  if (kind === "delta")
    return {
      lines: describeChanges(result),
      title: "Compared with the original",
    };
  throw unreadable();
};
