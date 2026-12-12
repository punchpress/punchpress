import { BRUSH_SIZE_RANGE } from "../../tools/brush-settings";
import {
  getSelectionModeSetting,
  type MagneticLassoSettings,
  type SelectionToolSettings,
} from "../../tools/selection/selection-tool-settings";
import type { OptionSpec } from "./option-types";
import type { ToolOption, ToolOptionsEntry } from "./tool-options";

const MODE_LABELS = {
  add: "Add",
  intersect: "Intersect",
  replace: "New",
  subtract: "Subtract",
};

const FEATHER_SPEC: OptionSpec = {
  id: "feather",
  kind: "range",
  label: "Feather",
  max: 250,
  min: 0,
  step: 1,
  unit: "px",
};

const ANTI_ALIAS_SPEC: OptionSpec = {
  id: "antiAlias",
  kind: "bool",
  label: "Anti-alias",
};

const SAMPLE_ALL_LAYERS_SPEC: OptionSpec = {
  id: "sampleAllLayers",
  kind: "bool",
  label: "Sample all layers",
};

const setting = (
  key: keyof SelectionToolSettings,
  spec: OptionSpec
): ToolOption => ({
  get: (editor) => editor.selectionToolSettings[key],
  set: (editor, value) => editor.setSelectionToolSettings({ [key]: value }),
  spec,
});

// Quick Selection keeps its own mode and offers only New, Add, Subtract.
const modeOption = (toolId: string): ToolOption => {
  const { key, modes } = getSelectionModeSetting(toolId);

  return setting(key, {
    id: "mode",
    kind: "enum",
    label: "Mode",
    values: modes.map((mode) => ({ label: MODE_LABELS[mode], value: mode })),
  });
};

// `magneticWidth` → `magnetic.width`; shown only for the Magnetic Lasso.
const magneticOption = (
  key: keyof MagneticLassoSettings,
  spec: OptionSpec
): ToolOption => {
  return {
    get: (editor) => editor.selectionToolSettings.magnetic[key],
    isAvailable: (editor) =>
      editor.selectionToolSettings.lassoKind === "magnetic",
    set: (editor, value) =>
      editor.setSelectionToolSettings({
        magnetic: { ...editor.selectionToolSettings.magnetic, [key]: value },
      }),
    spec,
  };
};

// Pixel selection tools' options-bar settings, read and written through
// `editor.selectionToolSettings` in stored units, the fields Studio's
// `selection-tool-fields` shows.
export const SELECTION_TOOL_OPTIONS: Readonly<
  Record<string, ToolOptionsEntry>
> = {
  lasso: {
    label: "Lasso",
    options: [
      modeOption("lasso"),
      setting("lassoKind", {
        id: "kind",
        kind: "enum",
        label: "Tool",
        values: [
          { label: "Lasso", value: "freehand" },
          { label: "Polygonal", value: "polygonal" },
          { label: "Magnetic", value: "magnetic" },
        ],
      }),
      setting("feather", FEATHER_SPEC),
      setting("antiAlias", ANTI_ALIAS_SPEC),
      magneticOption("width", {
        id: "magneticWidth",
        kind: "range",
        label: "Width",
        max: 256,
        min: 1,
        step: 1,
        unit: "px",
      }),
      magneticOption("contrast", {
        id: "magneticContrast",
        kind: "range",
        label: "Contrast",
        max: 1,
        min: 0.01,
        step: 0.01,
        unit: "percent",
      }),
      magneticOption("frequency", {
        id: "magneticFrequency",
        kind: "range",
        label: "Frequency",
        max: 100,
        min: 0,
        step: 1,
      }),
    ],
    watch: (editor) => [editor.selectionToolSettings],
  },
  magicWand: {
    label: "Magic Wand",
    options: [
      modeOption("magicWand"),
      setting("tolerance", {
        id: "tolerance",
        kind: "range",
        label: "Tolerance",
        max: 255,
        min: 0,
        step: 1,
      }),
      setting("antiAlias", ANTI_ALIAS_SPEC),
      setting("contiguous", {
        id: "contiguous",
        kind: "bool",
        label: "Contiguous",
      }),
      setting("sampleAllLayers", SAMPLE_ALL_LAYERS_SPEC),
    ],
    watch: (editor) => [editor.selectionToolSettings],
  },
  marquee: {
    label: "Marquee",
    options: [
      modeOption("marquee"),
      setting("marqueeShape", {
        id: "shape",
        kind: "enum",
        label: "Tool",
        values: [
          { label: "Rectangular", value: "rect" },
          { label: "Elliptical", value: "ellipse" },
        ],
      }),
      setting("feather", FEATHER_SPEC),
      setting("antiAlias", ANTI_ALIAS_SPEC),
    ],
    watch: (editor) => [editor.selectionToolSettings],
  },
  quickSelection: {
    label: "Quick Selection",
    options: [
      modeOption("quickSelection"),
      setting("quickSelectionSize", {
        curve: "log",
        id: "size",
        kind: "range",
        label: "Size",
        max: BRUSH_SIZE_RANGE.max,
        min: BRUSH_SIZE_RANGE.min,
        step: 1,
        unit: "px",
      }),
      setting("antiAlias", ANTI_ALIAS_SPEC),
      setting("sampleAllLayers", SAMPLE_ALL_LAYERS_SPEC),
    ],
    watch: (editor) => [editor.selectionToolSettings],
  },
};
