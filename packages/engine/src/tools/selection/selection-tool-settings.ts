import type { SelectionMode } from "../../pixel-selection/mask";

/** Options bar state shared by the selection tools (session only). */
export type SelectionToolSettings = {
  antiAlias: boolean;
  /** Feather radius in plane px, applied when a selection commits. */
  feather: number;
  marqueeShape: "ellipse" | "rect";
  /** Mode used when no modifier is held at pointer-down. */
  mode: SelectionMode;
};

export const DEFAULT_SELECTION_TOOL_SETTINGS: SelectionToolSettings = {
  antiAlias: true,
  feather: 0,
  marqueeShape: "rect",
  mode: "replace",
};
