import type { Vectorization } from "@punchpress/vectorizer";

const solidPath = /<path fill="#[\da-f]{6}"(?: fill-opacity="[\d.]+")?/gi;
const hex = /^#[\da-f]{6}(?:[\da-f]{2})?$/i;

export const prepareHostedColors = (source: Vectorization) => {
  const inks = [
    ...new Set(
      source.layers
        .filter((layer) => !layer.gradient)
        .map((layer) => layer.color)
    ),
  ];
  const paint = (edits: ReadonlyMap<string, string>) => {
    if (!edits.size) return source;
    const layers = source.layers.map((layer) => {
      const next = edits.get(layer.color);
      if (!next || layer.gradient) return layer;
      if (!hex.test(next)) throw new Error("Invalid ink color.");
      const color = next.slice(0, 7).toLowerCase();
      const opacity =
        next.length === 9
          ? Number(
              (
                ((layer.opacity ?? 1) * Number.parseInt(next.slice(7), 16)) /
                255
              ).toFixed(6)
            )
          : layer.opacity;
      return { ...layer, color, opacity };
    });
    const solids = layers.filter((layer) => !layer.gradient);
    let index = 0;
    const svg = source.svg.replace(solidPath, () => {
      const { color, opacity } = solids[index];
      index += 1;
      return (
        '<path fill="' +
        color +
        '"' +
        (opacity === undefined ? "" : ' fill-opacity="' + opacity + '"')
      );
    });
    if (index !== solids.length)
      throw new Error("Could not recolor the preview.");
    return {
      ...source,
      svg,
      layers,
      palette: [...new Set(layers.map((l) => l.color))],
    };
  };
  return { inks, paint };
};
