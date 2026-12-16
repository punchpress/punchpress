import type { ShapeKindDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import type { Point } from "../nodes";
import {
  getSelectionModeSetting,
  getSteppedBrushSize,
  type RasterStrokeSettings,
  type SelectionMode,
  type SelectionToolSettings,
} from "../raster";
import { BrushTool } from "./brush/brush-tool";
import { setActiveTool as setEditorActiveTool } from "./editing/editing-actions";
import {
  createEditorPathEditingApi,
  type EditorPathEditingApi,
} from "./editor-path-editing-api";
import {
  createEditorTextEditingApi,
  type EditorTextEditingApi,
} from "./editor-text-editing-api";
import {
  createEditorToolsInputApi,
  type EditorToolsInputApi,
} from "./editor-tools-input-api";
import { PenTool } from "./pen/pen-tool";
import type { PenHoverState } from "./pen/pen-tool-types";
import type { Tool } from "./tool";

export interface EditorToolsApi extends EditorToolsInputApi {
  readonly active: string;
  readonly brushResizeAnchor: Point | null;
  readonly current: Tool;
  get(toolId: string): Tool | undefined;
  getBrushPresetId(toolId?: string): string | null;
  getBrushSettings(toolId?: string): RasterStrokeSettings | null;
  getPenHoverState(): PenHoverState | null;
  getPenPreviewState(): {
    contourIndex: number;
    handleIn?: Point;
    kind: string;
    nodeId: string;
    pointer: Point;
    target: { segmentIndex: number; type: "start-anchor" } | null;
  } | null;
  has(toolId: string): boolean;
  readonly nextShapeKind: ShapeKindDocument;
  readonly pathEditing: EditorPathEditingApi;
  readonly penDirectSelectionModifierPressed: boolean;
  readonly penPointTypeToggleModifierPressed: boolean;
  selectBrushPreset(presetId: string, toolId?: string): void;
  readonly selectionMode: SelectionMode;
  readonly selectionModes: readonly SelectionMode[];
  readonly selectionToolSettings: SelectionToolSettings;
  setActive(toolId: string): void;
  setBrushSettings(
    patch: Partial<RasterStrokeSettings> | null | undefined,
    toolId?: string
  ): void;
  setNextShapeKind(shape: ShapeKindDocument): void;
  setSelectionMode(mode: SelectionMode): void;
  setSelectionToolSettings(patch: Partial<SelectionToolSettings>): void;
  stepBrushSize(direction: 1 | -1, toolId?: string): void;
  readonly textEditing: EditorTextEditingApi;
}

export const createEditorToolsApi = (editor: Editor): EditorToolsApi => {
  const input = createEditorToolsInputApi(editor);
  const pathEditing = createEditorPathEditingApi(editor);
  const textEditing = createEditorTextEditingApi(editor);

  const api: EditorToolsApi = {
    ...input,
    pathEditing,
    textEditing,

    get active() {
      return editor.getState().activeTool;
    },

    get nextShapeKind() {
      return editor.getState().nextShapeKind;
    },

    get current() {
      return (
        editor.pixelSelection.colorRange.samplingTool ||
        editor.toolRegistry.get(api.active) ||
        (editor.toolRegistry.get("pointer") as Tool)
      );
    },

    get(toolId) {
      return editor.toolRegistry.get(toolId);
    },

    has(toolId) {
      return editor.toolRegistry.has(toolId);
    },

    get penDirectSelectionModifierPressed() {
      return editor.getState().penDirectSelectionModifierPressed;
    },

    get penPointTypeToggleModifierPressed() {
      return editor.getState().penPointTypeToggleModifierPressed;
    },

    get brushResizeAnchor() {
      return editor.getState().brushResizeAnchor;
    },

    get selectionToolSettings() {
      return editor.getState().selectionToolSettings;
    },

    setSelectionToolSettings(patch) {
      editor.getState().setSelectionToolSettings(patch);
    },

    get selectionMode() {
      return api.selectionToolSettings[getSelectionModeSetting(api.active).key];
    },

    get selectionModes() {
      return getSelectionModeSetting(api.active).modes;
    },

    setSelectionMode(mode) {
      api.setSelectionToolSettings({
        [getSelectionModeSetting(api.active).key]: mode,
      });
    },

    setActive(toolId) {
      if (toolId !== api.active) {
        editor.pixelSelection.edit.cancel();
        editor.pixelSelection.paint.setSampling(false);
      }
      if (editor.raster.cropSession && toolId !== api.active) {
        editor.raster.commitCrop();
      }
      if (toolId === "hand" && toolId !== api.active) {
        editor.viewport.setInteracting(false);
      }
      setEditorActiveTool(editor, toolId);
    },

    setNextShapeKind(shape) {
      editor.getState().setNextShapeKind(shape);
    },

    getPenPreviewState() {
      const tool = editor.toolRegistry.get("pen");
      return tool instanceof PenTool ? tool.getPreviewState() : null;
    },

    getPenHoverState() {
      const tool = editor.toolRegistry.get("pen");
      return tool instanceof PenTool ? tool.getHoverState() : null;
    },

    getBrushSettings(toolId) {
      const resolvedToolId = toolId ?? api.active;
      if (!(resolvedToolId === "brush" || resolvedToolId === "eraser")) {
        return null;
      }

      const tool = editor.toolRegistry.get(resolvedToolId);
      return tool instanceof BrushTool ? tool.getSettings() : null;
    },

    getBrushPresetId(toolId) {
      const resolvedToolId = toolId ?? api.active;
      if (!(resolvedToolId === "brush" || resolvedToolId === "eraser")) {
        return null;
      }

      const state = editor.getState();

      return resolvedToolId === "eraser"
        ? state.eraserPresetId
        : state.brushPresetId;
    },

    setBrushSettings(patch, toolId) {
      editor.getState().setBrushSettings(patch, toolId);
    },

    stepBrushSize(direction, toolId) {
      const resolvedToolId = toolId ?? api.active;
      const settings = api.getBrushSettings(resolvedToolId);

      if (settings) {
        api.setBrushSettings(
          { size: getSteppedBrushSize(settings.size, direction) },
          resolvedToolId
        );
      }
    },

    selectBrushPreset(presetId, toolId) {
      editor.getState().selectBrushPreset(presetId, toolId);
    },
  };

  return api;
};
