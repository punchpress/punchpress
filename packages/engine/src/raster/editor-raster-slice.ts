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

export interface EditorRasterSlice {
  beginRasterResize(nodeId: string): RasterResizeSession | null;
  readonly brushSizeRange: { readonly max: number; readonly min: number };
  cancelCrop(): boolean;
  cancelRasterResize(nodeId?: string): void;
  cancelRasterStroke(): void;
  canPaintAt(point: Point, tool?: string): boolean;
  commitCrop(): boolean;
  commitRasterResize(
    session: RasterResizeSession | null | undefined
  ): Promise<boolean>;
  getRasterCropPreviewNode(): ImageNodeDocument | null;
  getRasterPixelFootprint(
    options: RasterPixelFootprintOptions
  ): RasterPixelFootprint;
  getRasterResizeState(nodeId: string): EditorRasterResizeState | null;
  getRasterSampling(footprint: RasterPixelFootprint): RasterSampling;
  getRasterSurfaceBounds(nodeId: string | null | undefined): RasterRect | null;
  getRasterSurfacePixelSize(nodeId: string | null | undefined): Size | null;
  getRasterTargetState(input?: {
    point?: Point | null;
    tool?: string;
  }): RasterTargetState;
  getRasterWritableBounds(nodeId: string | null | undefined): RasterRect | null;
  isPixelSelectionTool(toolId: string): boolean;
  isRasterAspectRatioLocked(nodeId: string): boolean;
  readonly rasterCropSession: RasterCropSession | null;
  resizeRaster(
    nodeId: string,
    size?: {
      height?: number;
      transform?: Partial<TransformDocument>;
      width?: number;
    }
  ): Promise<boolean>;
  setRasterAspectRatioLocked(nodeId: string, locked: boolean): boolean;
  shouldShowPixelGrid(footprint: RasterPixelFootprint): boolean;
  startCrop(nodeId?: string | null): boolean;
  updateCrop(rect: RasterCropRect): boolean;
  updateRasterResize(
    session: RasterResizeSession | null | undefined,
    size: RequestedRasterSize
  ): Size | null;
}

export const editorRasterSlice: EditorRasterSlice & ThisType<Editor> = {
  get brushSizeRange() {
    return BRUSH_SIZE_RANGE;
  },

  get rasterCropSession() {
    return this.getState().rasterCropSession;
  },

  getRasterPixelFootprint(options) {
    return getEditorRasterPixelFootprint(options);
  },

  getRasterSampling(footprint) {
    return getEditorRasterSampling(footprint);
  },

  shouldShowPixelGrid(footprint) {
    return shouldEditorShowPixelGrid(footprint);
  },

  isPixelSelectionTool(toolId) {
    return isEditorPixelSelectionTool(toolId);
  },

  isRasterAspectRatioLocked(nodeId) {
    return this.rasterAspectRatioLocks.get(nodeId) ?? true;
  },

  setRasterAspectRatioLocked(nodeId, locked) {
    if (this.getNode(nodeId)?.type !== "image") {
      return false;
    }

    this.rasterAspectRatioLocks.set(nodeId, Boolean(locked));
    this.notifyInteractionPreviewChanged();
    return true;
  },

  getRasterResizeState(nodeId) {
    return this.rasterResizeStates.get(nodeId) ?? null;
  },

  resizeRaster(nodeId, size) {
    return resizeEditorRaster(this, nodeId, size);
  },

  beginRasterResize(nodeId) {
    return beginEditorRasterResize(this, nodeId);
  },

  updateRasterResize(session, size) {
    return updateEditorRasterResize(this, session, size);
  },

  commitRasterResize(session) {
    return commitEditorRasterResize(this, session);
  },

  cancelRasterResize(nodeId) {
    cancelEditorRasterResize(this, nodeId);
  },

  getRasterTargetState(input) {
    return getEditorRasterTargetState(this, input);
  },

  canPaintAt(point, tool) {
    const resolvedTool = tool ?? this.activeTool;
    return this.pixelSelection.isQuickMask
      ? Boolean(this.pixelSelection.getGesturePlane(point))
      : this.getRasterTargetState({ point, tool: resolvedTool }).enabled;
  },

  getRasterWritableBounds(nodeId) {
    return getEditorRasterWritableBounds(this, this.getNode(nodeId));
  },

  getRasterSurfaceBounds(nodeId) {
    return getEditorRasterSurfaceBounds(this, this.getNode(nodeId));
  },

  getRasterSurfacePixelSize(nodeId) {
    return getEditorRasterSurfacePixelSize(this, this.getNode(nodeId));
  },

  startCrop(nodeId) {
    return startEditorRasterCrop(
      this,
      nodeId === undefined ? this.selectedNodeId : nodeId
    );
  },

  updateCrop(rect) {
    return updateEditorRasterCrop(this, rect);
  },

  commitCrop() {
    return commitEditorRasterCrop(this);
  },

  cancelCrop() {
    return cancelEditorRasterCrop(this);
  },

  getRasterCropPreviewNode() {
    return getEditorRasterCropPreviewNode(this);
  },

  cancelRasterStroke() {
    this.rasterStrokeRuntime.cancelActiveStroke();
  },
};
