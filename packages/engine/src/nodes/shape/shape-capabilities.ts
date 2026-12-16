import type {
  ShapeKindDocument,
  ShapeNodeDocument,
} from "@punchpress/punch-schema";
import {
  getPaintExtent,
  getPaintHitStyle,
  getPaintSignature,
} from "../../appearance";
import type { NodeCapabilities } from "../node-capabilities-types";
import { toTransformedWorldFrame, toWorldFrame } from "../node-frame-utils";
import {
  createPaintedHitRegion,
  withNodeGeometryBehavior,
} from "../primitives/node-geometry";
import {
  applyPaintStyleToHitRegions,
  inflateGeometryBounds,
} from "../primitives/paint-geometry";
import { flattenVectorContour } from "../vector/vector-engine";
import { createDefaultShapeNode } from "./model";
import {
  buildShapeNodePath,
  getShapeCornerCurveSegments,
  getShapeEditablePathContours,
  getShapeNodeBounds,
  getShapeRenderedPathContours,
  supportsShapeEditablePath,
} from "./shape-engine";

export const shapeNodeCapabilities: NodeCapabilities<ShapeNodeDocument> & {
  createDefaultNode: typeof createDefaultShapeNode;
} = {
  applyPaintToGeometry: (node, baseGeometry) => {
    const outsideReach = getPaintExtent(node).outsideReach;
    const bbox = inflateGeometryBounds(baseGeometry.bbox, outsideReach);

    return withNodeGeometryBehavior({
      ...baseGeometry,
      bbox,
      hitRegions: applyPaintStyleToHitRegions(
        baseGeometry.hitRegions,
        getPaintHitStyle(node)
      ),
      selectionBounds: bbox,
    });
  },

  buildGeometry: (node) => {
    const bbox = getShapeNodeBounds(node, 0);
    const contours = (getShapeRenderedPathContours(node) ?? []).flatMap(
      flattenVectorContour
    );

    return withNodeGeometryBehavior({
      bbox,
      guide: null,
      paintBox: bbox,
      hitRegions: [
        createPaintedHitRegion({
          contours,
          ...getPaintHitStyle(node),
        }),
      ],
      id: node.id,
      paths: [
        {
          d: buildShapeNodePath(node),
          key: `${node.shape}-0`,
        },
      ],
      ready: true,
      selectionBounds: bbox,
    });
  },

  createDefaultNode: (shape?: ShapeKindDocument) => {
    return createDefaultShapeNode(shape);
  },

  getFrameFromGeometry: (node, geometry, surface) => {
    switch (surface) {
      case "render":
        return toWorldFrame(node, geometry?.bbox || getShapeNodeBounds(node));
      case "selection":
      case "transform":
        return toTransformedWorldFrame(
          node,
          geometry?.bbox || getShapeNodeBounds(node)
        );
      default:
        return null;
    }
  },

  getFrame: (editor, nodeId, node, surface) => {
    const geometry = editor.nodes.getGeometry(nodeId);

    return shapeNodeCapabilities.getFrameFromGeometry(node, geometry, surface);
  },

  getGeometrySignature: (node) => {
    return JSON.stringify({
      cornerRadii: node.cornerRadii,
      cornerRadius: node.cornerRadius ?? 0,
      height: node.height,
      points: node.points,
      shape: node.shape,
      width: node.width,
    });
  },

  getPaintSignature: (node) => {
    return getPaintSignature(node);
  },

  getLocalBounds: (editor, nodeId, node, surface) => {
    if (!(
      surface === "render" ||
      surface === "selection" ||
      surface === "transform"
    )) {
      return null;
    }

    return editor.nodes.getGeometry(nodeId)?.bbox || getShapeNodeBounds(node);
  },

  getSurfaceGeometry: (editor, nodeId) => {
    return editor.nodes.getGeometry(nodeId);
  },

  getHitBounds: (editor, nodeId, node) => {
    return editor.nodes.getGeometry(nodeId)?.bbox || getShapeNodeBounds(node);
  },

  getEditCapabilities: (_, __, node) => ({
    canEditPath: supportsShapeEditablePath(node),
    canEditText: false,
    guide: null,
    hasExpandedHitBounds: false,
    pathEditingOverlayMode: supportsShapeEditablePath(node)
      ? "replace-transform"
      : "keep-transform",
    requiresPathEditing: supportsShapeEditablePath(node),
  }),

  getSourceKind: () => "vector",

  getResizeMode: () => "bounds",

  getRotateMode: () => "self",

  canPersistPathEditing: (node) => supportsShapeEditablePath(node),

  getEditablePathSession: (editor, nodeId, node) => {
    const contours = getShapeEditablePathContours(node);

    if (!contours) {
      return null;
    }

    return {
      backend: "vector-path",
      cornerCurveSegments: getShapeCornerCurveSegments(node),
      contours: editor.tools.pathEditing.getPreviewContours(nodeId) || contours,
      interactionPolicy: {
        canInsertPoint: true,
      },
      nodeId,
      nodeType: node.type,
      selectedPoints:
        editor.tools.pathEditing.nodeId === nodeId
          ? editor.tools.pathEditing.points
          : [],
      selectedPoint:
        editor.tools.pathEditing.nodeId === nodeId
          ? editor.tools.pathEditing.point
          : null,
    };
  },

  type: "shape",
};
