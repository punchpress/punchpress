import type {
  NodeDocument,
  VectorContourDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import {
  buildNodeCapabilityGeometry,
  buildPathNodeGeometry,
  buildVectorNodeGeometry,
  getNodeTransformForPinnedWorldPoint,
  getNodeWorldTransform,
  getShapePathEditResult,
  type LegacyVectorNodeWithContours,
  type PathEditingPointRef,
  type Point,
  rotateVector,
} from "../../nodes";
import { measurePerf } from "../../perf-hooks";
import { PERF_SPANS } from "../../perf-labels";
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
  const node = editor.nodes.get(nodeId);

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
  const session = editor.nodes.getEditablePathSession(nodeId);

  if (!(session && contours)) {
    return false;
  }

  switch (session.backend) {
    case "vector-path":
      if (session.nodeType === "shape") {
        const node = editor.nodes.get(nodeId);
        if (node?.type !== "shape") return false;
        const result = getShapePathEditResult(node, contours, "replace");
        if (!result) return false;

        const patch = result.kind === "shape" ? result.patch : result.node;
        const { pinnedLocalPoint, pinnedWorldPoint } = options ?? {};
        let update = patch;
        if (pinnedLocalPoint && pinnedWorldPoint) {
          const geometry =
            result.kind === "shape"
              ? buildNodeCapabilityGeometry({ ...node, ...result.patch })
              : buildVectorNodeGeometry(result.node);
          if (geometry?.bbox) {
            const position = getNodeTransformForPinnedWorldPoint(
              node,
              geometry.bbox,
              pinnedLocalPoint,
              pinnedWorldPoint
            );
            update = {
              ...patch,
              transform: { ...node.transform, ...position },
            };
          }
        }

        editor.run(() => {
          editor.getState().updateNodeById(nodeId, update);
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
  delta: Point
) => {
  return measurePerf(PERF_SPANS.pathPointMove, () => {
    const session = editor.nodes.getEditablePathSession(nodeId);
    const points = editor.tools.pathEditing.points;
    const node = editor.nodes.get(nodeId);
    const bounds = editor.nodes.getTransformBounds(nodeId);

    if (!(session?.contours && points.length > 0 && node && bounds)) {
      return false;
    }

    const frame = getNodeWorldTransform(node, bounds);
    const offset = rotateVector(delta, -frame.rotation);
    const nextContours = offsetEditablePathPoints(session.contours, points, {
      x: offset.x / (frame.scaleX || 1),
      y: offset.y / (frame.scaleY || 1),
    });

    if (!nextContours) {
      return false;
    }

    return updateEditablePath(editor, nodeId, nextContours, {
      pinnedLocalPoint: frame.localCenter,
      pinnedWorldPoint: frame.worldCenter,
    });
  });
};
