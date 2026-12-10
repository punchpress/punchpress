import type { RasterPlanePixels } from "../raster/contracts";
import type { SelectionPlane } from "./plane";
import { preparePlaneLayer } from "./plane-layer";

/**
 * Reads the plane's pixels (RGBA, straight alpha, plane-sized) for a
 * pixel-sampling selection: the active Raster alone, or every visible Raster
 * on the plane in z-order with its opacity when `sampleAllLayers` is on or
 * the active layer is not a visible Raster. Hidden layers, vector, and text
 * layers are not sampled.
 * Null when the runtime cannot read pixels or nothing is there to sample.
 */
export const samplePlane = async (
  editor,
  plane: SelectionPlane,
  { sampleAllLayers = false }: { sampleAllLayers?: boolean } = {}
): Promise<RasterPlanePixels | null> => {
  const readPlanePixels = editor.rasterSurface?.readPlanePixels;
  const active = sampleAllLayers ? null : getActiveRasterId(editor, plane);
  const nodeIds = active ? [active] : getVisibleRasterIds(editor, plane);

  if (!readPlanePixels || nodeIds.length === 0) {
    return null;
  }

  const prepared = await Promise.all(
    nodeIds.map((nodeId) => preparePlaneLayer(editor, plane, nodeId))
  );
  const layers = prepared.flatMap((layer) => {
    if (!layer) {
      return [];
    }

    return active ? [{ ...layer, opacity: 1 }] : [layer];
  });

  if (layers.length === 0) {
    return null;
  }

  return readPlanePixels({
    layers,
    plane: { height: plane.height, width: plane.width },
    rect: { height: plane.height, width: plane.width, x: 0, y: 0 },
  });
};

const getActiveRasterId = (editor, plane: SelectionPlane) => {
  const node =
    plane.kind === "raster"
      ? editor.getNode(plane.id)
      : editor.activeLayerId && editor.getNode(editor.activeLayerId);

  return node?.type === "image" &&
    editor.isNodeEffectivelyVisible(node.id) &&
    (plane.kind === "raster" || isOnPlane(editor, node, plane.id))
    ? node.id
    : null;
};

const getVisibleRasterIds = (editor, plane: SelectionPlane): string[] => {
  if (plane.kind === "raster") {
    return editor.isNodeEffectivelyVisible(plane.id) ? [plane.id] : [];
  }

  return editor.nodes
    .filter(
      (node) =>
        node.type === "image" &&
        isOnPlane(editor, node, plane.id) &&
        editor.isNodeEffectivelyVisible(node.id)
    )
    .map((node) => node.id);
};

const isOnPlane = (editor, node, planeId: string) => {
  let parentId = node.parentId;

  while (parentId) {
    if (parentId === planeId) {
      return true;
    }

    parentId = editor.getNode(parentId)?.parentId;
  }

  return false;
};
