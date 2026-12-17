import type {
  ImageNodeDocument,
  TransformDocument,
} from "@punchpress/punch-schema";
import type { RasterCropSession } from "../document";
import type { Editor } from "../editor";
import type { EditorRasterResizeState } from "../editor-types";
import type { Point, Size } from "../nodes";
import { BRUSH_SIZE_RANGE } from "./brush-settings";
import {
  getRasterSurfaceBounds as getEditorRasterSurfaceBounds,
  getRasterSurfacePixelSize as getEditorRasterSurfacePixelSize,
  getRasterTargetState as getEditorRasterTargetState,
  getRasterWritableBounds as getEditorRasterWritableBounds,
  type RasterTargetState,
} from "./brush-target";
import { hasRasterCrop } from "./brush-target-bounds";
import type { RasterRect } from "./contracts";
import {
  cancelRasterCrop as cancelEditorRasterCrop,
  commitRasterCrop as commitEditorRasterCrop,
  getRasterCropPreviewNode as getEditorRasterCropPreviewNode,
  type RasterCropRect,
  startRasterCrop as startEditorRasterCrop,
  updateRasterCrop as updateEditorRasterCrop,
} from "./crop";
import { isPixelSelectionTool as isEditorPixelSelectionTool } from "./pixel-selection/selection-tool-settings";
import {
  getRasterPixelFootprint as getEditorRasterPixelFootprint,
  getRasterSampling as getEditorRasterSampling,
  type RasterPixelFootprint,
  type RasterPixelFootprintOptions,
  type RasterSampling,
  shouldShowPixelGrid as shouldEditorShowPixelGrid,
} from "./presentation";
import {
  beginRasterResize as beginEditorRasterResize,
  cancelRasterResize as cancelEditorRasterResize,
  commitRasterResize as commitEditorRasterResize,
  type RasterResizeSession,
  resizeRaster as resizeEditorRaster,
  updateRasterResize as updateEditorRasterResize,
} from "./resize";
import type { RequestedRasterSize } from "./resize-math";

export interface EditorRasterApi {
  beginResize(nodeId: string): RasterResizeSession | null;
  readonly brushSizeRange: { readonly max: number; readonly min: number };
  cancelCrop(): boolean;
  cancelResize(nodeId?: string): void;
  cancelStroke(): void;
  canPaintAt(point: Point, tool?: string): boolean;
  commitCrop(): boolean;
  commitResize(
    session: RasterResizeSession | null | undefined
  ): Promise<boolean>;
  readonly cropSession: RasterCropSession | null;
  getCropPreviewNode(): ImageNodeDocument | null;
  hasCrop(nodeId: string): boolean;
  getPixelFootprint(options: RasterPixelFootprintOptions): RasterPixelFootprint;
  getResizeState(nodeId: string): EditorRasterResizeState | null;
  getSampling(footprint: RasterPixelFootprint): RasterSampling;
  getSurfaceBounds(nodeId: string | null | undefined): RasterRect | null;
  getSurfacePixelSize(nodeId: string | null | undefined): Size | null;
  getTargetState(input?: {
    point?: Point | null;
    tool?: string;
  }): RasterTargetState;
  getWritableBounds(nodeId: string | null | undefined): RasterRect | null;
  isAspectRatioLocked(nodeId: string): boolean;
  isPixelSelectionTool(toolId: string): boolean;
  resize(
    nodeId: string,
    size?: {
      height?: number;
      transform?: Partial<TransformDocument>;
      width?: number;
    }
  ): Promise<boolean>;
  setAspectRatioLocked(nodeId: string, locked: boolean): boolean;
  shouldShowPixelGrid(footprint: RasterPixelFootprint): boolean;
  startCrop(nodeId?: string | null): boolean;
  updateCrop(rect: RasterCropRect): boolean;
  updateResize(
    session: RasterResizeSession | null | undefined,
    size: RequestedRasterSize
  ): Size | null;
}

export const createEditorRasterApi = (editor: Editor): EditorRasterApi => {
  const api: EditorRasterApi = {
    get brushSizeRange() {
      return BRUSH_SIZE_RANGE;
    },

    get cropSession() {
      return editor.getState().rasterCropSession;
    },

    hasCrop(nodeId) {
      const node = editor.nodes.get(nodeId);
      return node?.type === "image" && hasRasterCrop(node);
    },

    getPixelFootprint(options) {
      return getEditorRasterPixelFootprint(options);
    },

    getSampling(footprint) {
      return getEditorRasterSampling(footprint);
    },

    shouldShowPixelGrid(footprint) {
      return shouldEditorShowPixelGrid(footprint);
    },

    isPixelSelectionTool(toolId) {
      return isEditorPixelSelectionTool(toolId);
    },

    isAspectRatioLocked(nodeId) {
      return editor.rasterAspectRatioLocks.get(nodeId) ?? true;
    },

    setAspectRatioLocked(nodeId, locked) {
      if (editor.nodes.get(nodeId)?.type !== "image") {
        return false;
      }

      editor.rasterAspectRatioLocks.set(nodeId, Boolean(locked));
      editor.selection.preview.notifyInteractionChanged();
      return true;
    },

    getResizeState(nodeId) {
      return editor.rasterResizeStates.get(nodeId) ?? null;
    },

    resize(nodeId, size) {
      return resizeEditorRaster(editor, nodeId, size);
    },

    beginResize(nodeId) {
      return beginEditorRasterResize(editor, nodeId);
    },

    updateResize(session, size) {
      return updateEditorRasterResize(editor, session, size);
    },

    commitResize(session) {
      return commitEditorRasterResize(editor, session);
    },

    cancelResize(nodeId) {
      cancelEditorRasterResize(editor, nodeId);
    },

    getTargetState(input) {
      return getEditorRasterTargetState(editor, input);
    },

    canPaintAt(point, tool) {
      const resolvedTool = tool ?? editor.tools.active;
      return editor.pixelSelection.isQuickMask
        ? Boolean(editor.pixelSelection.getGesturePlane(point))
        : api.getTargetState({ point, tool: resolvedTool }).enabled;
    },

    getWritableBounds(nodeId) {
      return getEditorRasterWritableBounds(editor, editor.nodes.get(nodeId));
    },

    getSurfaceBounds(nodeId) {
      return getEditorRasterSurfaceBounds(editor, editor.nodes.get(nodeId));
    },

    getSurfacePixelSize(nodeId) {
      return getEditorRasterSurfacePixelSize(editor, editor.nodes.get(nodeId));
    },

    startCrop(nodeId) {
      return startEditorRasterCrop(
        editor,
        nodeId === undefined ? editor.selection.id : nodeId
      );
    },

    updateCrop(rect) {
      return updateEditorRasterCrop(editor, rect);
    },

    commitCrop() {
      return commitEditorRasterCrop(editor);
    },

    cancelCrop() {
      return cancelEditorRasterCrop(editor);
    },

    getCropPreviewNode() {
      return getEditorRasterCropPreviewNode(editor);
    },

    cancelStroke() {
      editor.rasterStrokeRuntime.cancelActiveStroke();
    },
  };

  return api;
};
