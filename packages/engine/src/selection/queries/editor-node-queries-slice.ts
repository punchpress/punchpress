import type { NodeDocument, TextNodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type {
  Bounds,
  EditablePathSession,
  NodeEditCapabilities,
  NodeFrame,
  NodeGeometryPath,
  NodeRenderGeometry,
  NodeResizeMode,
  NodeRotateMode,
  Point,
} from "../../nodes";
import type { PenHoverState } from "../../tools";
import { isEditableCurveNode as isEditorEditableCurveNode } from "../marquee-select";
import { getNodeLocalTransformBounds as getEditorNodeLocalTransformBounds } from "../transform/node-transform-matrix";
import {
  getCanvasTransformOverlayState as getEditorCanvasTransformOverlayState,
  getHoveredNodePreview as getEditorHoveredNodePreview,
  getTextPathOverlayState as getEditorTextPathOverlayState,
  getVectorPathOverlayState as getEditorVectorPathOverlayState,
} from "./canvas-overlay-queries";
import {
  getEditablePathSession as getEditorEditablePathSession,
  getLayerRow as getEditorLayerRow,
  getNodeEditCapabilities as getEditorNodeEditCapabilities,
  getNodeFrame as getEditorNodeFrame,
  getNodeGeometry as getEditorNodeGeometry,
  getNodeHitBounds as getEditorNodeHitBounds,
  getNodeRenderBounds as getEditorNodeRenderBounds,
  getNodeRenderFrame as getEditorNodeRenderFrame,
  getNodeRenderGeometry as getEditorNodeRenderGeometry,
  getNodeResizeMode as getEditorNodeResizeMode,
  getNodeRotateMode as getEditorNodeRotateMode,
  getNodeSelectionFrame as getEditorNodeSelectionFrame,
  getNodeTransformBounds as getEditorNodeTransformBounds,
  getNodeTransformFrame as getEditorNodeTransformFrame,
  getNodeWorldBounds as getEditorNodeWorldBounds,
  getNodeWorldCorners as getEditorNodeWorldCorners,
  getSelectionFrameKey as getEditorSelectionFrameKey,
  getSelectionPreviewDelta as getEditorSelectionPreviewDelta,
  getSelectionTransformFrame as getEditorSelectionTransformFrame,
  hitTestNodePoint as hitTestEditorNodePoint,
} from "./node-queries";

export interface EditorNodeQueriesSlice {
  getCanvasTransformOverlayState(): {
    isDraggable: boolean;
    isResizable: boolean;
    isRotatable: boolean;
    mode: "multi" | "single";
    nodeIds: string[];
    selectedGroupNodeId: string | null;
    selectedNodeId: string | null;
    selectionGhost: {
      bbox: Bounds;
      nodeId: string;
      paths: NodeGeometryPath[];
    } | null;
  } | null;
  getEditablePathSession(nodeId?: string | null): EditablePathSession | null;
  getHoveredNodePreview():
    | {
        bbox?: undefined;
        bounds: Bounds | null;
        kind: "bounds";
        paths?: undefined;
        transform: string | undefined;
      }
    | {
        bbox: Bounds;
        bounds: Bounds;
        kind: "path";
        paths: NodeGeometryPath[];
        transform: string | undefined;
      }
    | null;
  getLayerRow(nodeId: string): {
    isActive: boolean;
    isArtboard: boolean;
    isBackmost: boolean;
    isContainer: boolean;
    isEmpty: boolean;
    isFrontmost: boolean;
    isGroup: boolean;
    isSelected: boolean;
    isVector: boolean;
    isVisible: boolean;
    label: string;
    node: NodeDocument;
    visibilityLabel: string;
  } | null;
  getNodeEditCapabilities(
    nodeId: string | null | undefined
  ): NodeEditCapabilities | null;
  getNodeFrame(nodeId: string | null | undefined): NodeFrame | null;
  getNodeGeometry(nodeId: string | null | undefined): NodeRenderGeometry | null;
  getNodeHitBounds(nodeId: string | null | undefined): Bounds | null;
  getNodeLocalTransformBounds(nodeId: string | null | undefined): Bounds | null;
  getNodeRenderBounds(nodeId: string | null | undefined): Bounds | null;
  getNodeRenderFrame(nodeId: string | null | undefined): NodeFrame | null;
  getNodeRenderGeometry(
    nodeId: string | null | undefined
  ): NodeRenderGeometry | null;
  getNodeResizeMode(nodeId: string | null | undefined): NodeResizeMode;
  getNodeRotateMode(nodeId: string | null | undefined): NodeRotateMode;
  getNodeSelectionFrame(nodeId: string | null | undefined): NodeFrame | null;
  getNodeTransformBounds(nodeId: string | null | undefined): Bounds | null;
  getNodeTransformFrame(nodeId: string | null | undefined): NodeFrame | null;
  getNodeWorldBounds(nodeId: string | null | undefined): Bounds | null;
  getNodeWorldCorners(nodeId: string | null | undefined): Point[];
  getSelectionFrameKey(nodeIds?: string[]): string;
  getSelectionPreviewDelta(nodeIds?: readonly string[]): Point | null;
  getSelectionTransformFrame(
    nodeIds?: readonly string[],
    options?: Parameters<typeof getEditorSelectionTransformFrame>[2]
  ): NodeFrame | null;
  getTextPathOverlayState(): {
    geometry: NodeRenderGeometry;
    isPathEditing: boolean;
    isSelectionRotating: boolean;
    isTextPathPositioning: boolean;
    node: TextNodeDocument;
    previewDelta: Point | null;
  } | null;
  getVectorPathOverlayState(): {
    editablePathSession: EditablePathSession;
    geometry: NodeRenderGeometry;
    isPathEditing: boolean;
    node: NodeDocument;
    penHover: PenHoverState | null;
    penPreview: {
      contourIndex: number;
      handleIn?: Point;
      kind: string;
      nodeId: string;
      pointer: Point;
      target: { segmentIndex: number; type: "start-anchor" } | null;
    } | null;
    previewDelta: Point | null;
  } | null;
  hitTestNodePoint(
    nodeId: string,
    point: Point,
    options?: Parameters<typeof hitTestEditorNodePoint>[3]
  ): boolean;
  isEditableCurveNode(nodeId: string | null | undefined): boolean;
}

export const editorNodeQueriesSlice: EditorNodeQueriesSlice & ThisType<Editor> =
  {
    getLayerRow(nodeId) {
      return getEditorLayerRow(this, nodeId);
    },

    getNodeGeometry(nodeId) {
      return nodeId ? getEditorNodeGeometry(this, nodeId) : null;
    },

    getNodeRenderGeometry(nodeId) {
      return nodeId ? getEditorNodeRenderGeometry(this, nodeId) : null;
    },

    hitTestNodePoint(nodeId, point, options = {}) {
      return hitTestEditorNodePoint(this, nodeId, point, options);
    },

    getNodeRenderFrame(nodeId) {
      return nodeId ? getEditorNodeRenderFrame(this, nodeId) : null;
    },

    getNodeWorldCorners(nodeId) {
      return nodeId ? getEditorNodeWorldCorners(this, nodeId) : [];
    },

    getNodeWorldBounds(nodeId) {
      return nodeId ? getEditorNodeWorldBounds(this, nodeId) : null;
    },

    getHoveredNodePreview() {
      return getEditorHoveredNodePreview(this);
    },

    getCanvasTransformOverlayState() {
      return getEditorCanvasTransformOverlayState(this);
    },

    getTextPathOverlayState() {
      return getEditorTextPathOverlayState(this);
    },

    getVectorPathOverlayState() {
      return getEditorVectorPathOverlayState(this);
    },

    getNodeRenderBounds(nodeId) {
      return nodeId ? getEditorNodeRenderBounds(this, nodeId) : null;
    },

    getNodeHitBounds(nodeId) {
      return nodeId ? getEditorNodeHitBounds(this, nodeId) : null;
    },

    getNodeLocalTransformBounds(nodeId) {
      return nodeId ? getEditorNodeLocalTransformBounds(this, nodeId) : null;
    },

    isEditableCurveNode(nodeId) {
      return isEditorEditableCurveNode(this.getNode(nodeId));
    },

    getNodeEditCapabilities(nodeId) {
      return nodeId ? getEditorNodeEditCapabilities(this, nodeId) : null;
    },

    getNodeResizeMode(nodeId) {
      return nodeId ? getEditorNodeResizeMode(this, nodeId) : "none";
    },

    getNodeRotateMode(nodeId) {
      return nodeId ? getEditorNodeRotateMode(this, nodeId) : "none";
    },

    getEditablePathSession(nodeId) {
      const resolvedNodeId =
        nodeId === undefined ? this.pathEditingNodeId : nodeId;
      return resolvedNodeId
        ? getEditorEditablePathSession(this, resolvedNodeId)
        : null;
    },

    getNodeSelectionFrame(nodeId) {
      return nodeId ? getEditorNodeSelectionFrame(this, nodeId) : null;
    },

    getNodeTransformFrame(nodeId) {
      return nodeId ? getEditorNodeTransformFrame(this, nodeId) : null;
    },

    getNodeTransformBounds(nodeId) {
      return nodeId ? getEditorNodeTransformBounds(this, nodeId) : null;
    },

    getNodeFrame(nodeId) {
      return nodeId ? getEditorNodeFrame(this, nodeId) : null;
    },

    getSelectionTransformFrame(nodeIds, options) {
      return getEditorSelectionTransformFrame(
        this,
        nodeIds ?? this.selectedNodeIds,
        options
      );
    },

    getSelectionPreviewDelta(nodeIds) {
      return getEditorSelectionPreviewDelta(
        this,
        nodeIds ?? this.selectedNodeIds
      );
    },

    getSelectionFrameKey(nodeIds) {
      return getEditorSelectionFrameKey(this, nodeIds ?? this.selectedNodeIds);
    },
  };
