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

export interface EditorNodeQueriesApi {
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
  getEditCapabilities(
    nodeId: string | null | undefined
  ): NodeEditCapabilities | null;
  getFrame(nodeId: string | null | undefined): NodeFrame | null;
  getGeometry(nodeId: string | null | undefined): NodeRenderGeometry | null;
  getHitBounds(nodeId: string | null | undefined): Bounds | null;
  getHoveredPreview():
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
  getLocalTransformBounds(nodeId: string | null | undefined): Bounds | null;
  getRenderBounds(nodeId: string | null | undefined): Bounds | null;
  getRenderFrame(nodeId: string | null | undefined): NodeFrame | null;
  getRenderGeometry(
    nodeId: string | null | undefined
  ): NodeRenderGeometry | null;
  getResizeMode(nodeId: string | null | undefined): NodeResizeMode;
  getRotateMode(nodeId: string | null | undefined): NodeRotateMode;
  getSelectionFrame(nodeId: string | null | undefined): NodeFrame | null;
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
  getTransformBounds(nodeId: string | null | undefined): Bounds | null;
  getTransformFrame(nodeId: string | null | undefined): NodeFrame | null;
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
  getWorldBounds(nodeId: string | null | undefined): Bounds | null;
  getWorldCorners(nodeId: string | null | undefined): Point[];
  hitTestPoint(
    nodeId: string,
    point: Point,
    options?: Parameters<typeof hitTestEditorNodePoint>[3]
  ): boolean;
  isEditableCurve(nodeId: string | null | undefined): boolean;
}

export const createEditorNodeQueriesApi = (
  editor: Editor
): EditorNodeQueriesApi => ({
  getLayerRow(nodeId) {
    return getEditorLayerRow(editor, nodeId);
  },

  getGeometry(nodeId) {
    return nodeId ? getEditorNodeGeometry(editor, nodeId) : null;
  },

  getRenderGeometry(nodeId) {
    return nodeId ? getEditorNodeRenderGeometry(editor, nodeId) : null;
  },

  hitTestPoint(nodeId, point, options = {}) {
    return hitTestEditorNodePoint(editor, nodeId, point, options);
  },

  getRenderFrame(nodeId) {
    return nodeId ? getEditorNodeRenderFrame(editor, nodeId) : null;
  },

  getWorldCorners(nodeId) {
    return nodeId ? getEditorNodeWorldCorners(editor, nodeId) : [];
  },

  getWorldBounds(nodeId) {
    return nodeId ? getEditorNodeWorldBounds(editor, nodeId) : null;
  },

  getHoveredPreview() {
    return getEditorHoveredNodePreview(editor);
  },

  getCanvasTransformOverlayState() {
    return getEditorCanvasTransformOverlayState(editor);
  },

  getTextPathOverlayState() {
    return getEditorTextPathOverlayState(editor);
  },

  getVectorPathOverlayState() {
    return getEditorVectorPathOverlayState(editor);
  },

  getRenderBounds(nodeId) {
    return nodeId ? getEditorNodeRenderBounds(editor, nodeId) : null;
  },

  getHitBounds(nodeId) {
    return nodeId ? getEditorNodeHitBounds(editor, nodeId) : null;
  },

  getLocalTransformBounds(nodeId) {
    return nodeId ? getEditorNodeLocalTransformBounds(editor, nodeId) : null;
  },

  isEditableCurve(nodeId) {
    return isEditorEditableCurveNode(editor.nodes.get(nodeId));
  },

  getEditCapabilities(nodeId) {
    return nodeId ? getEditorNodeEditCapabilities(editor, nodeId) : null;
  },

  getResizeMode(nodeId) {
    return nodeId ? getEditorNodeResizeMode(editor, nodeId) : "none";
  },

  getRotateMode(nodeId) {
    return nodeId ? getEditorNodeRotateMode(editor, nodeId) : "none";
  },

  getEditablePathSession(nodeId) {
    const resolvedNodeId =
      nodeId === undefined ? editor.tools.pathEditing.nodeId : nodeId;
    return resolvedNodeId
      ? getEditorEditablePathSession(editor, resolvedNodeId)
      : null;
  },

  getSelectionFrame(nodeId) {
    return nodeId ? getEditorNodeSelectionFrame(editor, nodeId) : null;
  },

  getTransformFrame(nodeId) {
    return nodeId ? getEditorNodeTransformFrame(editor, nodeId) : null;
  },

  getTransformBounds(nodeId) {
    return nodeId ? getEditorNodeTransformBounds(editor, nodeId) : null;
  },

  getFrame(nodeId) {
    return nodeId ? getEditorNodeFrame(editor, nodeId) : null;
  },

  getSelectionTransformFrame(nodeIds, options) {
    return getEditorSelectionTransformFrame(
      editor,
      nodeIds ?? editor.selection.ids,
      options
    );
  },

  getSelectionPreviewDelta(nodeIds) {
    return getEditorSelectionPreviewDelta(
      editor,
      nodeIds ?? editor.selection.ids
    );
  },

  getSelectionFrameKey(nodeIds) {
    return getEditorSelectionFrameKey(editor, nodeIds ?? editor.selection.ids);
  },
});
