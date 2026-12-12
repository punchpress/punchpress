import type { ShapeKindDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { RASTER_BRUSH_PRESETS } from "../../raster/brush-preset";
import type { RasterStrokeSettings } from "../../raster/contracts";
import { BRUSH_SIZE_RANGE } from "../../tools/brush-settings";
import type { FontDescriptorInput } from "../state/store/editor-store-types";
import type { OptionGroup, OptionSpec } from "./option-types";
import { SHAPE_KIND_VALUES } from "./option-values";
import { SELECTION_TOOL_OPTIONS } from "./selection-tool-options";

// Tool options read and write existing editor state; they never touch history.
export interface ToolOption {
  get(editor: Editor): unknown;
  /** Absent options are left out of the group and ignore `setOption`. */
  isAvailable?(editor: Editor): boolean;
  set(editor: Editor, value: unknown): void;
  spec: OptionSpec;
}

export interface ToolOptionsEntry {
  label: string;
  options: readonly ToolOption[];
  // Store slices the options read; an unchanged list returns the cached group.
  watch(editor: Editor): readonly unknown[];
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

const brushOption = (
  toolId: "brush" | "eraser",
  spec: OptionSpec
): ToolOption => {
  if (spec.id === "preset") {
    return {
      get: (editor: Editor) => editor.getBrushToolPresetId(toolId),
      set: (editor: Editor, value: unknown) => {
        if (typeof value === "string") {
          editor.selectBrushPreset(value, toolId);
        }
      },
      spec,
    };
  }

  const settingKey = spec.id as keyof RasterStrokeSettings;

  return {
    get: (editor: Editor) => editor.getBrushToolSettings(toolId)?.[settingKey],
    set: (editor: Editor, value: unknown) =>
      editor.setBrushSettings({ [spec.id]: value }, toolId),
    spec,
  };
};

const brushEntry = (
  toolId: "brush" | "eraser",
  label: string
): ToolOptionsEntry => ({
  label,
  options: BRUSH_SPECS.filter(
    (spec) => toolId === "brush" || spec.id !== "color"
  ).map((spec) => brushOption(toolId, spec)),
  watch: (editor: Editor) => [
    editor.getBrushToolSettings(toolId),
    editor.getBrushToolPresetId(toolId),
  ],
});

export const TOOL_OPTIONS: Readonly<Record<string, ToolOptionsEntry>> = {
  ...SELECTION_TOOL_OPTIONS,
  brush: brushEntry("brush", "Brush"),
  eraser: brushEntry("eraser", "Eraser"),
  shape: {
    label: "Shape",
    options: [
      {
        get: (editor) => editor.nextShapeKind,
        set: (editor, value) =>
          editor.setNextShapeKind(value as ShapeKindDocument),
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
        set: (editor, value) =>
          editor.setDefaultFont(value as FontDescriptorInput),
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
  editor: Editor,
  toolId: string = editor.activeTool
): OptionGroup | null => {
  const entry = TOOL_OPTIONS[toolId];

  if (!entry) {
    return null;
  }

  const deps = entry.watch(editor);
  const cache = groupCache.get(editor) ?? new Map();
  const cached = cache.get(toolId);

  if (
    cached &&
    cached.deps.every((dep: unknown, index: number) => dep === deps[index])
  ) {
    return cached.group;
  }

  const group: OptionGroup = {
    id: toolId,
    label: entry.label,
    options: entry.options
      .filter((option) => option.isAvailable?.(editor) ?? true)
      .map((option) => ({
        spec: option.spec,
        value: { type: "shared", value: option.get(editor) },
      })),
  };

  cache.set(toolId, { deps, group });
  groupCache.set(editor, cache);
  return group;
};

export const getToolOption = (
  editor: Editor,
  toolId: string,
  optionId: string
): ToolOption | null => {
  const option = TOOL_OPTIONS[toolId]?.options.find(
    (candidate) => candidate.spec.id === optionId
  );

  return option && (option.isAvailable?.(editor) ?? true) ? option : null;
};
