import type { SelectionMode } from "../../pixel-selection/mask";

/** Options bar state shared by the selection tools (session only). */
export type SelectionToolSettings = {
  antiAlias: boolean;
  /** Feather radius in plane px, applied when a selection commits. */
  feather: number;
  marqueeShape: "ellipse" | "rect";
  /** Mode used when no modifier is held at pointer-down. */
  mode: SelectionMode;
  /** Magic Wand: per-channel difference (0..255) a pixel may differ by. */
  tolerance: number;
  /** Magic Wand: only pixels connected to the clicked one. */
  contiguous: boolean;
  /** Magic Wand, Quick Selection: sample every visible Raster. */
  sampleAllLayers: boolean;
  /** Quick Selection brush diameter in plane px. */
  quickSelectionSize: number;
  /** Quick Selection's own mode; it switches to add after a stroke. */
  quickSelectionMode: SelectionMode;
};

export const DEFAULT_SELECTION_TOOL_SETTINGS: SelectionToolSettings = {
  antiAlias: true,
  feather: 0,
  marqueeShape: "rect",
  mode: "replace",
  tolerance: 32,
  contiguous: true,
  sampleAllLayers: false,
  quickSelectionSize: 30,
  quickSelectionMode: "replace",
};
