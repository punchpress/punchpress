import { RASTER_BRUSH_PRESETS } from "../raster/brush-preset";
import { BRUSH_SIZE_RANGE } from "../tools/brush-settings";
import { SHAPE_KIND_VALUES } from "./option-values";
import type { OptionGroup, OptionSpec } from "./option-types";

// Tool options read and write existing editor state; they never touch history.
interface ToolOption {
  get(editor): unknown;
  set(editor, value: unknown): void;
  spec: OptionSpec;
}

interface ToolOptionsEntry {
  label: string;
  options: readonly ToolOption[];
  // Store slices the options read; an unchanged list returns the cached group.
  watch(editor): readonly unknown[];
}

const percent = (id: string, label: string, extra = {}): OptionSpec => ({
  id,
  kind: "range",
  label,
  max: 1,
  min: 0,
  step: 0.01,
  unit: "percent",
  ...extra,
});

const BRUSH_SPECS: readonly OptionSpec[] = [
  {
    id: "preset",
    kind: "enum",
    label: "Preset",
    values: RASTER_BRUSH_PRESETS.map((preset) => ({
      label: preset.name,
      value: preset.id,
    })),
  },
  { id: "color", kind: "color", label: "Color" },
  {
    curve: "log",
    id: "size",
    kind: "range",
    label: "Size",
    max: BRUSH_SIZE_RANGE.max,
    min: BRUSH_SIZE_RANGE.min,
    step: 1,
    unit: "px",
  },
  percent("opacity", "Opacity"),
  percent("flow", "Flow"),
  percent("hardness", "Hardness"),
  percent("spacing", "Spacing", { advanced: true, max: 2 }),
  {
    advanced: true,
    id: "angle",
    kind: "range",
    label: "Angle",
    max: 180,
    min: -180,
    step: 1,
    unit: "deg",
  },
  percent("roundness", "Roundness", { advanced: true, min: 0.01 }),
  percent("smoothing", "Smoothing", { advanced: true }),
  percent("scatter", "Scatter", { advanced: true }),
  percent("sizeJitter", "Size jitter", { advanced: true }),
  percent("angleJitter", "Angle jitter", { advanced: true }),
];

const brushOption = (toolId: "brush" | "eraser", spec: OptionSpec) => {
  if (spec.id === "preset") {
    return {
      get: (editor) => editor.getBrushToolPresetId(toolId),
      set: (editor, value) => editor.selectBrushPreset(value, toolId),
      spec,
    };
  }

  return {
    get: (editor) => editor.getBrushToolSettings(toolId)?.[spec.id],
    set: (editor, value) =>
      editor.setBrushSettings({ [spec.id]: value }, toolId),
    spec,
  };
};

const brushEntry = (toolId: "brush" | "eraser", label: string) => ({
  label,
  options: BRUSH_SPECS.filter(
    (spec) => toolId === "brush" || spec.id !== "color"
  ).map((spec) => brushOption(toolId, spec)),
  watch: (editor) => [
    editor.getBrushToolSettings(toolId),
    editor.getBrushToolPresetId(toolId),
  ],
});

export const TOOL_OPTIONS: Readonly<Record<string, ToolOptionsEntry>> = {
  brush: brushEntry("brush", "Brush"),
  eraser: brushEntry("eraser", "Eraser"),
  shape: {
    label: "Shape",
    options: [
      {
        get: (editor) => editor.nextShapeKind,
        set: (editor, value) => editor.setNextShapeKind(value),
        spec: {
          id: "kind",
          kind: "enum",
          label: "Kind",
          values: SHAPE_KIND_VALUES,
        },
      },
    ],
    watch: (editor) => [editor.nextShapeKind],
  },
  text: {
    label: "Text",
    options: [
      {
        get: (editor) => editor.getDefaultFont(),
        set: (editor, value) => editor.setDefaultFont(value),
        spec: { id: "font", kind: "font", label: "Font" },
      },
    ],
    watch: (editor) => [editor.defaultFont],
  },
};

const groupCache = new WeakMap<
  object,
  Map<string, { deps: readonly unknown[]; group: OptionGroup }>
>();

export const getToolOptions = (
  editor,
  toolId: string = editor.activeTool
): OptionGroup | null => {
  const entry = TOOL_OPTIONS[toolId];

  if (!entry) {
    return null;
  }

  const deps = entry.watch(editor);
  const cache = groupCache.get(editor) ?? new Map();
  const cached = cache.get(toolId);

  if (cached && cached.deps.every((dep, index) => dep === deps[index])) {
    return cached.group;
  }

  const group: OptionGroup = {
    id: toolId,
    label: entry.label,
    options: entry.options.map((option) => ({
      spec: option.spec,
      value: { type: "shared", value: option.get(editor) },
    })),
  };

  cache.set(toolId, { deps, group });
  groupCache.set(editor, cache);
  return group;
};

export const getToolOption = (toolId: string, optionId: string) => {
  return (
    TOOL_OPTIONS[toolId]?.options.find(
      (option) => option.spec.id === optionId
    ) ?? null
  );
};
