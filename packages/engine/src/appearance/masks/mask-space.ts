import type { LayerMaskDocument, NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type { RasterRect } from "../../raster/contracts";
import {
  applyMatrixToPoint,
  getNodeLocalMatrix,
  IDENTITY_MATRIX,
  invertMatrix,
  multiplyMatrix,
} from "../../selection/transform/node-transform-matrix";
import { getRasterSurfaceBounds } from "../../tools/brush-target";
import type { Matrix } from "./mask-plan";
import { getTransformedRect } from "./mask-plane";

type MatrixArray = [number, number, number, number, number, number];

// Unpainted text, shape, and vector masks get this much room around the ink.
const MASK_ALLOCATION_MARGIN = 64;

// A node's content space into document space: node-local units for leaves
// (an image's sample plane, where its payload is placed), document space for
// groups, which have no transform of their own.
export const getContentMatrix = (
  editor: Editor,
  node: NodeDocument
): Matrix => {
  if (node.type === "group") {
    return IDENTITY_MATRIX;
  }

  return getNodeLocalMatrix(node, getContentGeometry(editor, node.id)?.bbox);
};

// A node's drawn geometry: its own, or for a vector that draws child paths,
// the vector's render geometry over them.
export const getContentGeometry = (editor: Editor, nodeId: string) =>
  editor.getNodeGeometry(nodeId) ?? editor.getNodeRenderGeometry(nodeId);

type MaskPlacementInput =
  | NonNullable<LayerMaskDocument["placement"]>
  | readonly number[];

// A mask's own space into document space: its layer's content space while
// linked, the placement captured at unlink otherwise.
export const getMaskMatrix = (
  editor: Editor,
  node: NodeDocument,
  mask: { linked: boolean; placement?: MaskPlacementInput | null }
): Matrix =>
  mask.linked || !mask.placement
    ? getContentMatrix(editor, node)
    : fromMatrixArray(mask.placement);

// Document points into mask space, for painting.
export const getDocumentToMask = (
  editor: Editor,
  node: NodeDocument,
  mask: { linked: boolean; placement?: MaskPlacementInput | null }
) => {
  const inverse = invertMatrix(getMaskMatrix(editor, node, mask));

  return (point: { x: number; y: number }) =>
    inverse ? applyMatrixToPoint(inverse, point) : point;
};

// Where the first stroke on an unpainted mask allocates its pixels, once: an
// image's whole writable plane; other kinds their ink plus a margin.
export const getMaskAllocationBounds = (
  editor: Editor,
  node: NodeDocument,
  mask: { linked: boolean; placement?: MaskPlacementInput | null }
): RasterRect | null => {
  const content = getContentRegion(editor, node);

  if (!content) {
    return null;
  }

  const inverse = invertMatrix(getMaskMatrix(editor, node, mask));

  if (!inverse) {
    return null;
  }

  const rect = getTransformedRect(
    multiplyMatrix(inverse, getContentMatrix(editor, node)),
    content
  );
  const margin = node.type === "image" ? 0 : MASK_ALLOCATION_MARGIN;

  return {
    height: Math.max(1, rect.height + margin * 2),
    width: Math.max(1, rect.width + margin * 2),
    x: rect.x - margin,
    y: rect.y - margin,
  };
};

export const getContentRegion = (
  editor: Editor,
  node: NodeDocument
): RasterRect | null => {
  if (node.type === "image") {
    return getRasterSurfaceBounds(editor, node);
  }

  if (node.type === "group") {
    const bounds = editor.getNodeWorldBounds(node.id);

    return bounds
      ? {
          height: bounds.height,
          width: bounds.width,
          x: bounds.minX,
          y: bounds.minY,
        }
      : null;
  }

  const bbox = getContentGeometry(editor, node.id)?.bbox;

  return bbox
    ? {
        height: bbox.maxY - bbox.minY,
        width: bbox.maxX - bbox.minX,
        x: bbox.minX,
        y: bbox.minY,
      }
    : null;
};

export const toMatrixArray = (matrix: Matrix): MatrixArray => [
  matrix.a,
  matrix.b,
  matrix.c,
  matrix.d,
  matrix.e,
  matrix.f,
];

export const fromMatrixArray = (values: MaskPlacementInput): Matrix => ({
  a: Number(values[0] ?? 1),
  b: Number(values[1] ?? 0),
  c: Number(values[2] ?? 0),
  d: Number(values[3] ?? 1),
  e: Number(values[4] ?? 0),
  f: Number(values[5] ?? 0),
});
