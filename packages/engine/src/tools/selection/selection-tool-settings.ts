import type { SelectionMode } from "../../pixel-selection/mask";

export type LassoKind = "freehand" | "magnetic" | "polygonal";

/** Magnetic Lasso options, Photoshop's names and defaults. */
export type MagneticLassoSettings = {
  /** Edge strength below this fraction (0..1) is ignored. */
  contrast: number;
  /** 0..100; higher places fastening points more often. */
  frequency: number;
  /** Edge search radius in plane px around the pointer. */
  width: number;
};

/** Options bar state shared by the selection tools (session only). */
export type SelectionToolSettings = {
  antiAlias: boolean;
  /** Feather radius in plane px, applied when a selection commits. */
  feather: number;
  lassoKind: LassoKind;
  magnetic: MagneticLassoSettings;
  marqueeShape: "ellipse" | "rect";
  /** Mode used when no modifier is held at pointer-down. */
  mode: SelectionMode;
};

export const LASSO_KINDS: readonly LassoKind[] = [
  "freehand",
  "polygonal",
  "magnetic",
];

export const DEFAULT_SELECTION_TOOL_SETTINGS: SelectionToolSettings = {
  antiAlias: true,
  feather: 0,
  lassoKind: "freehand",
  magnetic: { contrast: 0.1, frequency: 57, width: 10 },
  marqueeShape: "rect",
  mode: "replace",
};
