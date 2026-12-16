import type { CSSProperties } from "react";
import type { LayerRowEntry } from "./layers-list-helpers";

export const densities = {
  Compact: { row: 30, group: 26, preview: 16 },
  Standard: { row: 44, group: 34, preview: 28 },
  Gallery: { row: 64, group: 36, preview: 40 },
};
export type Density = keyof typeof densities;

export const readDensity = (): Density => {
  try {
    const saved = localStorage.getItem("punchpress.layerDensity");
    return saved === "Compact" || saved === "Gallery" ? saved : "Standard";
  } catch {
    return "Standard";
  }
};

export const layerLayout = (rows: LayerRowEntry[], density: Density) => {
  const { row, group, preview } = densities[density];
  const offsets = [0];
  let total = 0;
  for (const entry of rows) {
    total += entry.group ? group : row;
    offsets.push(total);
  }
  const style = {
    "--layer-row-height": row + "px",
    "--layer-group-height": group + "px",
    "--layer-preview-size": preview + "px",
    "--layer-preview-width": "var(--layer-preview-size)",
  } as CSSProperties;
  return { offsets, height: (total || row) + 4, style };
};

const locate = (offsets: number[], y: number) => {
  let low = 0;
  let high = offsets.length - 1;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (offsets[mid] <= y) low = mid;
    else high = mid - 1;
  }
  return low;
};
export const virtualRange = (
  offsets: number[],
  scroll: number,
  height: number
) => ({
  startIndex: Math.max(0, locate(offsets, scroll) - 8),
  endIndex: Math.min(offsets.length - 1, locate(offsets, scroll + height) + 9),
});
