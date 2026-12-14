import type { SelectionMode } from "./mask";

export type LassoKind = "freehand" | "magnetic" | "polygonal";

export type MagneticLassoSettings = {
  contrast: number;
  frequency: number;
  width: number;
};

export type SelectionToolSettings = {
  antiAlias: boolean;
  feather: number;
  lassoKind: LassoKind;
  magnetic: MagneticLassoSettings;
  marqueeShape: "ellipse" | "rect";
  mode: SelectionMode;
  tolerance: number;
  contiguous: boolean;
  sampleAllLayers: boolean;
  quickSelectionSize: number;
  quickSelectionMode: SelectionMode;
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
  tolerance: 32,
  contiguous: true,
  sampleAllLayers: false,
  quickSelectionSize: 30,
  quickSelectionMode: "replace",
};

const ALL_MODES: readonly SelectionMode[] = [
  "replace",
  "add",
  "subtract",
  "intersect",
];

const MODE_SETTINGS: Record<
  string,
  { key: "mode" | "quickSelectionMode"; modes: readonly SelectionMode[] }
> = {
  quickSelection: {
    key: "quickSelectionMode",
    modes: ["replace", "add", "subtract"],
  },
};
const SHARED_MODE_SETTING = { key: "mode", modes: ALL_MODES } as const;

export const PIXEL_SELECTION_TOOL_IDS = new Set([
  "marquee",
  "lasso",
  "magicWand",
  "quickSelection",
]);

export const isPixelSelectionTool = (toolId: string) =>
  PIXEL_SELECTION_TOOL_IDS.has(toolId);

export const getSelectionModeSetting = (toolId: string) =>
  MODE_SETTINGS[toolId] ?? SHARED_MODE_SETTING;
