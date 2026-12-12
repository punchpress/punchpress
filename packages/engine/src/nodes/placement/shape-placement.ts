import type {
  NodeDocument,
  ShapeKindDocument,
  ShapeNodeDocument,
} from "@punchpress/punch-schema";
import type { NodePatch } from "../../document/state/store/editor-store-types";
import type { Editor } from "../../editor";
import { finishEditingIfNeeded } from "../../tools/editing/editing-actions";
import {
  buildNodeCapabilityGeometry,
  getNodeFrameFromGeometry,
} from "../node-capabilities";
import type { Point } from "../primitives/geometry-types";
import { round } from "../primitives/math";
import { getGestureTolerancePx } from "../primitives/pointer-distance";
import { getArtboardParentPatch } from "./artboard-parent";
import { getErgonomicShapePatch } from "./ergonomic-starter-size";
import { fitFirstAddedNode, shouldFitFirstAddedNode } from "./first-add-fit";

export interface PlacementUpdateOptions {
  dragDistancePx?: number;
  point?: Point;
  preserveAspectRatio?: boolean;
}

export interface NodePlacementSession {
  cancel: () => boolean;
  complete: (options?: PlacementUpdateOptions) => boolean;
  update: (options?: PlacementUpdateOptions) => boolean;
}

const getBoxPlacementBounds = (
  originPoint: Point,
  currentPoint: Point,
  { preserveAspectRatio = false }: { preserveAspectRatio?: boolean } = {}
) => {
  const deltaX = currentPoint.x - originPoint.x;
  const deltaY = currentPoint.y - originPoint.y;
  let width = Math.max(1, Math.abs(deltaX));
  let height = Math.max(1, Math.abs(deltaY));

  if (preserveAspectRatio) {
    const size = Math.max(width, height);
    width = size;
    height = size;
  }

  const minX = deltaX >= 0 ? originPoint.x : originPoint.x - width;
  const minY = deltaY >= 0 ? originPoint.y : originPoint.y - height;

  return {
    centerX: round(minX + width / 2, 2),
    centerY: round(minY + height / 2, 2),
    height: round(height, 2),
    width: round(width, 2),
  };
};

const mergeNodeUpdate = (
  node: ShapeNodeDocument,
  nodeUpdate: NodePatch
): ShapeNodeDocument => {
  return {
    ...node,
    ...nodeUpdate,
    transform: {
      ...node.transform,
      ...(nodeUpdate.transform || {}),
    },
  };
};

const getShapePlacementPreviewFrames = (
  baseNode: ShapeNodeDocument | null | undefined,
  nodeUpdate: NodePatch | null | undefined
) => {
  if (!(baseNode && nodeUpdate)) {
    return null;
  }

  const previewNode = mergeNodeUpdate(baseNode, nodeUpdate);
  const geometry = buildNodeCapabilityGeometry(previewNode);

  return {
    renderFrame: getNodeFrameFromGeometry(previewNode, geometry, "render"),
    transformFrame: getNodeFrameFromGeometry(
      previewNode,
      geometry,
      "transform"
    ),
  };
};

const setShapePlacementPreview = (
  editor: Editor,
  nodeId: string,
  baseNode: ShapeNodeDocument,
  nodeUpdate: NodePatch
) => {
  const frames = getShapePlacementPreviewFrames(baseNode, nodeUpdate);

  if (!(frames?.renderFrame && frames?.transformFrame)) {
    return false;
  }

  editor.setSelectionDragPreview({
    effectiveNodeIdSet: new Set([nodeId]),
    nodeIdSet: new Set([nodeId]),
    nodeIds: [nodeId],
    resize: {
      frame: frames.renderFrame,
      nodeUpdate,
      transformFrame: frames.transformFrame,
    },
  });

  return true;
};

const mergePlacementPatches = (
  ...patches: (NodePatch | null | undefined)[]
): NodePatch | undefined => {
  const mergedPatch: NodePatch = Object.assign({}, ...patches.filter(Boolean));

  return Object.keys(mergedPatch).length > 0 ? mergedPatch : undefined;
};

export const beginShapePlacement = (
  editor: Editor,
  { point, shape }: { point: Point; shape: ShapeKindDocument }
): NodePlacementSession | null => {
  finishEditingIfNeeded(editor);

  const historyMark = editor.markHistoryStep("add shape");
  if (!historyMark) {
    return null;
  }

  let hasDragged = false;
  let nodeId: string | null = null;
  let previewNodeUpdate: NodePatch | null = null;
  const shouldFit = shouldFitFirstAddedNode(editor);

  const createShapeNode = (
    centerPoint: Point,
    patch: NodePatch | null = null
  ) => {
    const nextNodeId = editor.getState().addShapeNode(centerPoint, shape, {
      activatePointer: false,
      patch: mergePlacementPatches(
        getArtboardParentPatch(editor, centerPoint),
        patch
      ),
    });

    if (!nextNodeId) {
      editor.revertToMark(historyMark);
      return null;
    }

    nodeId = nextNodeId;
    return nodeId;
  };

  const applyPlacementPoint = (
    nextPoint: Point | undefined,
    {
      dragDistancePx = 0,
      preserveAspectRatio = false,
    }: { dragDistancePx?: number; preserveAspectRatio?: boolean } = {}
  ) => {
    if (
      !hasDragged &&
      dragDistancePx < getGestureTolerancePx("placementDrag")
    ) {
      return false;
    }

    if (!nextPoint) {
      return false;
    }

    const nextBounds = getBoxPlacementBounds(point, nextPoint, {
      preserveAspectRatio,
    });
    hasDragged = true;

    if (!nodeId) {
      return Boolean(
        createShapeNode(
          { x: nextBounds.centerX, y: nextBounds.centerY },
          {
            height: nextBounds.height,
            width: nextBounds.width,
          }
        )
      );
    }

    const node: NodeDocument | null = editor.getNode(nodeId);

    if (node?.type !== "shape") {
      return false;
    }

    previewNodeUpdate = {
      height: nextBounds.height,
      transform: {
        x: nextBounds.centerX,
        y: nextBounds.centerY,
      },
      width: nextBounds.width,
    };

    return setShapePlacementPreview(editor, nodeId, node, previewNodeUpdate);
  };

  const commitPreview = () => {
    editor.setSelectionDragPreview(null);

    if (!(nodeId && previewNodeUpdate)) {
      return;
    }

    editor.updateNode(nodeId, previewNodeUpdate);
    previewNodeUpdate = null;
  };

  return {
    cancel: () => {
      editor.setSelectionDragPreview(null);
      editor.setActiveTool("pointer");
      return editor.revertToMark(historyMark);
    },
    complete: ({
      dragDistancePx = 0,
      point: nextPoint = undefined,
      preserveAspectRatio = false,
    }: PlacementUpdateOptions = {}) => {
      const placementApplied = applyPlacementPoint(nextPoint, {
        dragDistancePx,
        preserveAspectRatio,
      });

      if (!(placementApplied || nodeId)) {
        createShapeNode(point, getErgonomicShapePatch(editor, point, shape));
      }

      commitPreview();
      editor.setActiveTool("pointer");
      const didCommit = editor.commitHistoryStep(historyMark);

      if (shouldFit && nodeId && !hasDragged) {
        fitFirstAddedNode(editor, nodeId);
      }

      return didCommit;
    },
    update: ({
      dragDistancePx = 0,
      point: nextPoint = undefined,
      preserveAspectRatio = false,
    }: PlacementUpdateOptions = {}) => {
      return applyPlacementPoint(nextPoint, {
        dragDistancePx,
        preserveAspectRatio,
      });
    },
  };
};
