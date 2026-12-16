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

const VIRTUAL_OVERSCAN_BEFORE = 10;
const VIRTUAL_OVERSCAN_AFTER = 11;
const VIRTUAL_RECOMPUTE_MARGIN = 4;

export interface VirtualWindow {
  endIndex: number;
  startIndex: number;
}

export const locateRowIndex = (offsets: number[], y: number) => {
  if (offsets.length < 2) {
    return -1;
  }

  let low = 0;
  let high = offsets.length - 2;

  if (y <= offsets[0]) {
    return 0;
  }

  if (y >= (offsets.at(-1) ?? 0)) {
    return high;
  }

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
): VirtualWindow => {
  const rowCount = Math.max(0, offsets.length - 1);

  if (rowCount === 0) {
    return { endIndex: 0, startIndex: 0 };
  }

  const visibleStart = locateRowIndex(offsets, scroll);
  const visibleEnd = locateRowIndex(offsets, scroll + height);

  return {
    startIndex: Math.max(0, visibleStart - VIRTUAL_OVERSCAN_BEFORE),
    endIndex: Math.min(rowCount, visibleEnd + VIRTUAL_OVERSCAN_AFTER),
  };
};

export const nextVirtualRange = (
  current: VirtualWindow,
  offsets: number[],
  scroll: number,
  height: number
): VirtualWindow => {
  const rowCount = Math.max(0, offsets.length - 1);

  if (rowCount === 0) {
    return current.startIndex === 0 && current.endIndex === 0
      ? current
      : { endIndex: 0, startIndex: 0 };
  }

  const visibleStart = locateRowIndex(offsets, scroll);
  const visibleEnd = locateRowIndex(offsets, scroll + height);
  const minSafeStart = Math.max(0, visibleStart - VIRTUAL_RECOMPUTE_MARGIN);
  const maxSafeEnd = Math.min(
    rowCount,
    visibleEnd + VIRTUAL_RECOMPUTE_MARGIN + 1
  );

  if (
    current.startIndex <= minSafeStart &&
    current.endIndex >= maxSafeEnd &&
    current.endIndex <= rowCount
  ) {
    return current;
  }

  const nextStart = Math.max(0, visibleStart - VIRTUAL_OVERSCAN_BEFORE);
  const nextEnd = Math.min(rowCount, visibleEnd + VIRTUAL_OVERSCAN_AFTER);

  if (current.startIndex === nextStart && current.endIndex === nextEnd) {
    return current;
  }

  return { endIndex: nextEnd, startIndex: nextStart };
};
