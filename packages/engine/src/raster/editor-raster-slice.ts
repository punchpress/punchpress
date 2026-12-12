import type {
  ImageNodeDocument,
  TransformDocument,
} from "@punchpress/punch-schema";
import type { RasterCropSession } from "../document/state/store/editor-store-types";
import type { Editor } from "../editor";
import type { EditorRasterResizeState } from "../editor-types";
import type { Point, Size } from "../nodes/primitives/geometry-types";
import {
  getRasterSurfaceBounds as getEditorRasterSurfaceBounds,
  getRasterSurfacePixelSize as getEditorRasterSurfacePixelSize,
  getRasterTargetState as getEditorRasterTargetState,
  getRasterWritableBounds as getEditorRasterWritableBounds,
  type RasterTargetState,
} from "../tools/brush-target";
import type { RasterRect } from "./contracts";
import {
  cancelRasterCrop as cancelEditorRasterCrop,
  commitRasterCrop as commitEditorRasterCrop,
  getRasterCropPreviewNode as getEditorRasterCropPreviewNode,
  type RasterCropRect,
  startRasterCrop as startEditorRasterCrop,
  updateRasterCrop as updateEditorRasterCrop,
} from "./crop";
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
  cancelCrop(): boolean;
  cancelRasterResize(nodeId?: string): void;
  cancelRasterStroke(): void;
  canPaintAt(point: Point, tool?: string): boolean;
  commitCrop(): boolean;
  commitRasterResize(
    session: RasterResizeSession | null | undefined
  ): Promise<boolean>;
  getRasterCropPreviewNode(): ImageNodeDocument | null;
  getRasterResizeState(nodeId: string): EditorRasterResizeState | null;
  getRasterSurfaceBounds(nodeId: string | null | undefined): RasterRect | null;
  getRasterSurfacePixelSize(nodeId: string | null | undefined): Size | null;
  getRasterTargetState(input?: {
    point?: Point | null;
    tool?: string;
  }): RasterTargetState;
  getRasterWritableBounds(nodeId: string | null | undefined): RasterRect | null;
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
  startCrop(nodeId?: string | null): boolean;
  updateCrop(rect: RasterCropRect): boolean;
  updateRasterResize(
    session: RasterResizeSession | null | undefined,
    size: RequestedRasterSize
  ): Size | null;
}

export const editorRasterSlice: EditorRasterSlice & ThisType<Editor> = {
  get rasterCropSession() {
    return this.getState().rasterCropSession;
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
