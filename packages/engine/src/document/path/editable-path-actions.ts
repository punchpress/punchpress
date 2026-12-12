import type {
  NodeDocument,
  VectorContourDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type {
  LegacyVectorNodeWithContours,
  PathEditingPointRef,
} from "../../nodes/node-capabilities-types";
import { buildPathNodeGeometry } from "../../nodes/path/path-engine";
import type { Point } from "../../nodes/primitives/geometry-types";
import { getNodeTransformForPinnedWorldPoint } from "../../nodes/primitives/rotation";
import { getShapePathEditResult } from "../../nodes/shape/shape-engine";
import { buildVectorNodeGeometry } from "../../nodes/vector/vector-engine";
import { measurePerf } from "../perf/perf-hooks";
import { PERF_SPANS } from "../perf/perf-labels";
import { toPathPointKey } from "../state/store/path/path-point-selection";

interface UpdateVectorContoursOptions {
  pinnedLocalPoint?: Point | null;
  pinnedWorldPoint?: Point | null;
}

export const updateVectorContours = (
  editor: Editor,
  nodeId: string,
  contours: VectorContourDocument[],
  {
    pinnedLocalPoint = null,
    pinnedWorldPoint = null,
  }: UpdateVectorContoursOptions = {}
) => {
  return measurePerf(PERF_SPANS.pathContoursUpdate, () =>
    updateVectorContoursImpl(editor, nodeId, contours, {
      pinnedLocalPoint,
      pinnedWorldPoint,
    })
  );
};

const updateVectorContoursImpl = (
  editor: Editor,
  nodeId: string,
  contours: VectorContourDocument[],
  {
    pinnedLocalPoint = null,
    pinnedWorldPoint = null,
  }: UpdateVectorContoursOptions = {}
) => {
  const node = editor.getNode(nodeId);

  if (!(node && contours)) {
    return false;
  }

  if (node.type === "path") {
    if (!contours.length) {
      return false;
    }

    editor.run(() => {
      editor.getState().updateNodeById(nodeId, (currentNode: NodeDocument) => {
        if (currentNode.type !== "path") {
          return currentNode;
        }

        const nextNode = {
          ...currentNode,
          contours,
        };
        const nextGeometry = buildPathNodeGeometry(nextNode);
        const nextTransform =
          nextGeometry?.bbox && pinnedLocalPoint && pinnedWorldPoint
            ? getNodeTransformForPinnedWorldPoint(
                nextNode,
                nextGeometry.bbox,
                pinnedLocalPoint,
                pinnedWorldPoint
              )
            : null;

        return {
          contours,
          transform: nextTransform
            ? {
                ...currentNode.transform,
                ...nextTransform,
              }
            : undefined,
        };
      });
    });

    return true;
  }

  if (node.type !== "vector") {
    return false;
  }

  editor.run(() => {
    editor.getState().updateNodeById(nodeId, (currentNode: NodeDocument) => {
      if (currentNode.type !== "vector") {
        return currentNode;
      }

      const nextNode: LegacyVectorNodeWithContours = {
        ...currentNode,
        contours,
      };
      const nextGeometry = buildVectorNodeGeometry(nextNode);
      const nextTransform =
        nextGeometry?.bbox && pinnedLocalPoint && pinnedWorldPoint
          ? getNodeTransformForPinnedWorldPoint(
              nextNode,
              nextGeometry.bbox,
              pinnedLocalPoint,
              pinnedWorldPoint
            )
          : null;

      return {
        ...currentNode,
        contours,
        transform: nextTransform
          ? {
              ...currentNode.transform,
              ...nextTransform,
            }
          : currentNode.transform,
      } as LegacyVectorNodeWithContours;
    });
  });

  return true;
};

export const updateEditablePath = (
  editor: Editor,
  nodeId: string,
  contours: VectorContourDocument[],
  options?: UpdateVectorContoursOptions
) => {
  const session = editor.getEditablePathSession(nodeId);

  if (!(session && contours)) {
    return false;
  }

  switch (session.backend) {
    case "vector-path":
      if (session.nodeType === "shape") {
        const node = editor.getNode(nodeId);
        const shapeEditResult =
          node?.type === "shape"
            ? getShapePathEditResult(node, contours, "replace")
            : null;

        if (!shapeEditResult) {
          return false;
        }

        editor.run(() => {
          editor
            .getState()
            .updateNodeById(
              nodeId,
              shapeEditResult.kind === "shape"
                ? shapeEditResult.patch
                : shapeEditResult.node
            );
        });

        return true;
      }

      return updateVectorContours(editor, nodeId, contours, options);
    default:
      return false;
  }
};

export const offsetEditablePathPoints = (
  contours: readonly VectorContourDocument[],
  points: readonly PathEditingPointRef[] | null | undefined,
  delta: Partial<Point>
) => {
  const pointKeys = new Set(
    (points || []).map((point) => toPathPointKey(point))
  );

  if (pointKeys.size === 0) {
    return null;
  }

  return contours.map((contour, contourIndex) => {
    return {
      ...contour,
      segments: contour.segments.map((segment, segmentIndex) => {
        if (!pointKeys.has(`${contourIndex}:${segmentIndex}`)) {
          return segment;
        }

        return {
          ...segment,
          point: {
            x: segment.point.x + (delta.x || 0),
            y: segment.point.y + (delta.y || 0),
          },
        };
      }),
    };
  });
};

export const moveSelectedPathPointsBy = (
  editor: Editor,
  nodeId: string,
  delta: Partial<Point>
) => {
  return measurePerf(PERF_SPANS.pathPointMove, () => {
    const session = editor.getEditablePathSession(nodeId);
    const points = editor.pathEditingPoints;

    if (!(session?.contours && points.length > 0)) {
      return false;
    }

    const nextContours = offsetEditablePathPoints(
      session.contours,
      points,
      delta
    );

    if (!nextContours) {
      return false;
    }

    return updateEditablePath(editor, nodeId, nextContours);
  });
};
