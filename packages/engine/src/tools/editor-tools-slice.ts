import type { ShapeKindDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import type { Point } from "../nodes/primitives/geometry-types";
import type { RasterStrokeSettings } from "../raster/contracts";
import type { SelectionMode } from "../raster/pixel-selection/mask";
import { getSteppedBrushSize } from "./brush-settings";
import { BrushTool } from "./brush-tool";
import { setActiveTool as setEditorActiveTool } from "./editing/editing-actions";
import {
  handleBlur as handleEditorBlur,
  handleCanvasShortcutKeyDown as handleEditorCanvasShortcutKeyDown,
  handleEditingShortcutKeyDown as handleEditorEditingShortcutKeyDown,
  handleKeyDown as handleEditorKeyDown,
  handlePenDirectSelectionModifierDown as handleEditorPenDirectSelectionModifierDown,
  handlePenDirectSelectionModifierUp as handleEditorPenDirectSelectionModifierUp,
  handlePenPointTypeToggleModifierDown as handleEditorPenPointTypeToggleModifierDown,
  handlePenPointTypeToggleModifierUp as handleEditorPenPointTypeToggleModifierUp,
  handleSpaceDown as handleEditorSpaceDown,
  handleSpaceUp as handleEditorSpaceUp,
} from "./input/keyboard-shortcuts";
import { PenTool } from "./pen-tool";
import type { PenHoverState } from "./pen-tool-types";
import {
  getSelectionModeSetting,
  type SelectionToolSettings,
} from "./selection/selection-tool-settings";
import type { Tool } from "./tool";

export interface EditorToolsSlice {
  readonly activeTool: string;
  readonly brushResizeAnchor: Point | null;
  readonly currentTool: Tool;
  dispatchCanvasPointerDown(
    info: Parameters<Tool["onCanvasPointerDown"]>[0]
  ): unknown;
  dispatchCanvasPointerLeave(_info?: unknown): boolean;
  dispatchCanvasPointerMove(
    info: Parameters<Tool["onCanvasPointerMove"]>[0]
  ): boolean;
  dispatchNodePointerDown(
    info: Parameters<Tool["onNodePointerDown"]>[0]
  ): unknown;
  getBrushToolPresetId(toolId?: string): string | null;
  getBrushToolSettings(toolId?: string): RasterStrokeSettings | null;
  getPenHoverState(): PenHoverState | null;
  getPenPreviewState(): {
    contourIndex: number;
    handleIn?: Point;
    kind: string;
    nodeId: string;
    pointer: Point;
    target: { segmentIndex: number; type: "start-anchor" } | null;
  } | null;
  handleBlur(): void;
  handleCanvasShortcutKeyDown(
    event: Parameters<typeof handleEditorCanvasShortcutKeyDown>[1],
    key: string
  ): boolean;
  handleEditingShortcutKeyDown(
    event: Parameters<typeof handleEditorEditingShortcutKeyDown>[1],
    key: string
  ): boolean;
  handleKeyDown(event: Parameters<typeof handleEditorKeyDown>[1]): void;
  handlePenDirectSelectionModifierDown(
    event: Parameters<typeof handleEditorPenDirectSelectionModifierDown>[1]
  ): void;
  handlePenDirectSelectionModifierUp(
    event: Parameters<typeof handleEditorPenDirectSelectionModifierUp>[1]
  ): void;
  handlePenPointTypeToggleModifierDown(
    event: Parameters<typeof handleEditorPenPointTypeToggleModifierDown>[1]
  ): void;
  handlePenPointTypeToggleModifierUp(
    event: Parameters<typeof handleEditorPenPointTypeToggleModifierUp>[1]
  ): void;
  handleSpaceDown(event: Parameters<typeof handleEditorSpaceDown>[1]): void;
  handleSpaceUp(event: Parameters<typeof handleEditorSpaceUp>[1]): void;
  readonly nextShapeKind: ShapeKindDocument;
  readonly penDirectSelectionModifierPressed: boolean;
  readonly penPointTypeToggleModifierPressed: boolean;
  selectBrushPreset(presetId: string, toolId?: string): void;
  readonly selectionMode: SelectionMode;
  readonly selectionModes: readonly SelectionMode[];
  readonly selectionToolSettings: SelectionToolSettings;
  setActiveTool(toolId: string): void;
  setBrushSettings(
    patch: Partial<RasterStrokeSettings> | null | undefined,
    toolId?: string
  ): void;
  setNextShapeKind(shape: ShapeKindDocument): void;
  setSelectionMode(mode: SelectionMode): void;
  setSelectionToolSettings(patch: Partial<SelectionToolSettings>): void;
  stepBrushSize(direction: 1 | -1, toolId?: string): void;
}

export const editorToolsSlice: EditorToolsSlice & ThisType<Editor> = {
  get activeTool() {
    return this.getState().activeTool;
  },

  get nextShapeKind() {
    return this.getState().nextShapeKind;
  },

  get currentTool() {
    return (
      this.pixelSelection.colorRange.samplingTool ||
      this.tools.get(this.activeTool) ||
      (this.tools.get("pointer") as Tool)
    );
  },

  get penDirectSelectionModifierPressed() {
    return this.getState().penDirectSelectionModifierPressed;
  },

  get penPointTypeToggleModifierPressed() {
    return this.getState().penPointTypeToggleModifierPressed;
  },

  get brushResizeAnchor() {
    return this.getState().brushResizeAnchor;
  },

  get selectionToolSettings() {
    return this.getState().selectionToolSettings;
  },

  setSelectionToolSettings(patch) {
    this.getState().setSelectionToolSettings(patch);
  },

  get selectionMode() {
    return this.selectionToolSettings[
      getSelectionModeSetting(this.activeTool).key
    ];
  },

  get selectionModes() {
    return getSelectionModeSetting(this.activeTool).modes;
  },

  setSelectionMode(mode) {
    this.setSelectionToolSettings({
      [getSelectionModeSetting(this.activeTool).key]: mode,
    });
  },

  setActiveTool(toolId) {
    if (this.rasterCropSession && toolId !== this.activeTool) {
      this.commitCrop();
    }
    if (toolId === "hand" && toolId !== this.activeTool) {
      this.setViewportInteracting(false);
    }
    setEditorActiveTool(this, toolId);
  },

  setNextShapeKind(shape) {
    this.getState().setNextShapeKind(shape);
  },

  dispatchCanvasPointerDown(info) {
    if (this.pixelSelection.transform.session) {
      return this.pixelSelection.transform.onPointerDown(info);
    }
    return this.currentTool.onCanvasPointerDown(info);
  },

  dispatchCanvasPointerLeave() {
    return this.currentTool.onCanvasPointerLeave();
  },

  dispatchCanvasPointerMove(info) {
    return this.currentTool.onCanvasPointerMove(info);
  },

  dispatchNodePointerDown(info) {
    if (this.pixelSelection.transform.session && info.point) {
      return this.pixelSelection.transform.onPointerDown({
        point: info.point,
      });
    }
    return this.currentTool.onNodePointerDown(info);
  },

  handleEditingShortcutKeyDown(event, key) {
    return handleEditorEditingShortcutKeyDown(this, event, key);
  },

  handleCanvasShortcutKeyDown(event, key) {
    return handleEditorCanvasShortcutKeyDown(this, event, key);
  },

  handleKeyDown(event) {
    handleEditorKeyDown(this, event);
  },

  handlePenDirectSelectionModifierDown(event) {
    handleEditorPenDirectSelectionModifierDown(this, event);
  },

  handlePenDirectSelectionModifierUp(event) {
    handleEditorPenDirectSelectionModifierUp(this, event);
  },

  handlePenPointTypeToggleModifierDown(event) {
    handleEditorPenPointTypeToggleModifierDown(this, event);
  },

  handlePenPointTypeToggleModifierUp(event) {
    handleEditorPenPointTypeToggleModifierUp(this, event);
  },

  handleSpaceDown(event) {
    handleEditorSpaceDown(this, event);
  },

  handleSpaceUp(event) {
    handleEditorSpaceUp(this, event);
  },

  handleBlur() {
    handleEditorBlur(this);
  },

  getPenPreviewState() {
    const tool = this.tools.get("pen");
    return tool instanceof PenTool ? tool.getPreviewState() : null;
  },

  getPenHoverState() {
    const tool = this.tools.get("pen");
    return tool instanceof PenTool ? tool.getHoverState() : null;
  },

  getBrushToolSettings(toolId) {
    const resolvedToolId = toolId ?? this.activeTool;
    if (!(resolvedToolId === "brush" || resolvedToolId === "eraser")) {
      return null;
    }

    const tool = this.tools.get(resolvedToolId);
    return tool instanceof BrushTool ? tool.getSettings() : null;
  },

  getBrushToolPresetId(toolId) {
    const resolvedToolId = toolId ?? this.activeTool;
    if (!(resolvedToolId === "brush" || resolvedToolId === "eraser")) {
      return null;
    }

    const state = this.getState();

    return resolvedToolId === "eraser"
      ? state.eraserPresetId
      : state.brushPresetId;
  },

  setBrushSettings(patch, toolId) {
    this.getState().setBrushSettings(patch, toolId);
  },

  stepBrushSize(direction, toolId) {
    const resolvedToolId = toolId ?? this.activeTool;
    const settings = this.getBrushToolSettings(resolvedToolId);

    if (settings) {
      this.setBrushSettings(
        { size: getSteppedBrushSize(settings.size, direction) },
        resolvedToolId
      );
    }
  },

  selectBrushPreset(presetId, toolId) {
    this.getState().selectBrushPreset(presetId, toolId);
  },
};
