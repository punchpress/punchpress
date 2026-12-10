import type { RasterPoint } from "../raster/contracts";
import {
  applyMatrixToPoint,
  getNodeLocalMatrix,
  invertMatrix,
  multiplyMatrix,
} from "../transform/node-transform-matrix";

export type AffineMatrix = {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
};

/**
 * The Photoshop "document" a Pixel Selection lives on: a Frame in
 * Frame-local units, or a standalone Raster's own pixels, at 1 px per unit.
 * The plane id is its node id.
 */
export type SelectionPlane = {
  height: number;
  id: string;
  kind: "frame" | "raster";
  width: number;
};

export const resolveSelectionPlane = (
  editor,
  nodeId: string | null = editor.activeLayerId
): SelectionPlane | null => {
  let node = nodeId ? editor.getNode(nodeId) : null;
  const layer = node;

  while (node) {
    if (node.type === "artboard") {
      return toPlane(node, "frame");
    }

    node = node.parentId ? editor.getNode(node.parentId) : null;
  }

  return layer?.type === "image" ? toPlane(layer, "raster") : null;
};

/** The topmost visible Frame under a world point. */
export const resolveSelectionPlaneAtPoint = (
  editor,
  point: RasterPoint
): SelectionPlane | null => {
  const frames = editor.nodes.filter(
    (node) =>
      node.type === "artboard" && editor.isNodeEffectivelyVisible(node.id)
  );

  for (let index = frames.length - 1; index >= 0; index -= 1) {
    const frame = frames[index];
    const local = worldToPlanePoint(editor, toPlane(frame, "frame"), point);

    if (
      local &&
      local.x >= 0 &&
      local.y >= 0 &&
      local.x <= frame.width &&
      local.y <= frame.height
    ) {
      return toPlane(frame, "frame");
    }
  }

  return null;
};

export const getPlaneToWorldMatrix = (
  editor,
  plane: SelectionPlane
): AffineMatrix | null => {
  const node = editor.getNode(plane.id);

  return node ? getNodeLocalMatrix(node, getLocalBox(node)) : null;
};

export const worldToPlanePoint = (
  editor,
  plane: SelectionPlane,
  point: RasterPoint
): RasterPoint | null => {
  const matrix = getPlaneToWorldMatrix(editor, plane);
  const inverse = matrix ? invertMatrix(matrix) : null;

  return inverse ? applyMatrixToPoint(inverse, point) : null;
};

export const planeToWorldPoint = (
  editor,
  plane: SelectionPlane,
  point: RasterPoint
): RasterPoint | null => {
  const matrix = getPlaneToWorldMatrix(editor, plane);

  return matrix ? applyMatrixToPoint(matrix, point) : null;
};

/**
 * Maps plane px to an image node's surface-local units (the space of
 * `RasterTarget.bounds` and Dab centers). Runtimes map those units to their
 * resident pixels.
 */
export const getPlaneToSurfaceMatrix = (
  editor,
  plane: SelectionPlane,
  imageNodeId: string
): AffineMatrix | null => {
  const image = editor.getNode(imageNodeId);
  const planeToWorld = getPlaneToWorldMatrix(editor, plane);
  const worldToImage =
    image?.type === "image"
      ? invertMatrix(getNodeLocalMatrix(image, getLocalBox(image)))
      : null;

  return planeToWorld && worldToImage
    ? multiplyMatrix(worldToImage, planeToWorld)
    : null;
};

const toPlane = (node, kind: SelectionPlane["kind"]): SelectionPlane => ({
  height: Math.max(1, Math.round(node.height)),
  id: node.id,
  kind,
  width: Math.max(1, Math.round(node.width)),
});

const getLocalBox = (node) => {
  const width = Math.max(1, node.width);
  const height = Math.max(1, node.height);

  return { height, maxX: width, maxY: height, minX: 0, minY: 0, width };
};
