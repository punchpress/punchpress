import {
  BRUSH_SIZE_RANGE,
  getSelectionModeSetting,
  type MagneticLassoSettings,
  type SelectionToolSettings,
} from "../../raster";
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
  get: (editor) => editor.tools.selectionToolSettings[key],
  set: (editor, value) =>
    editor.tools.setSelectionToolSettings({ [key]: value }),
  spec,
});

const modeOption = (toolId: string): ToolOption => {
  const { key, modes } = getSelectionModeSetting(toolId);

  return setting(key, {
    id: "mode",
    kind: "enum",
    label: "Mode",
    values: modes.map((mode) => ({ label: MODE_LABELS[mode], value: mode })),
  });
};

const magneticOption = (
  key: keyof MagneticLassoSettings,
  spec: OptionSpec
): ToolOption => {
  return {
    get: (editor) => editor.tools.selectionToolSettings.magnetic[key],
    isAvailable: (editor) =>
      editor.tools.selectionToolSettings.lassoKind === "magnetic",
    set: (editor, value) =>
      editor.tools.setSelectionToolSettings({
        magnetic: {
          ...editor.tools.selectionToolSettings.magnetic,
          [key]: value,
        },
      }),
    spec,
  };
};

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
    watch: (editor) => [editor.tools.selectionToolSettings],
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
    watch: (editor) => [editor.tools.selectionToolSettings],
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
    watch: (editor) => [editor.tools.selectionToolSettings],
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
    watch: (editor) => [editor.tools.selectionToolSettings],
  },
};
