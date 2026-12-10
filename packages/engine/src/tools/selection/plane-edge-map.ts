import { createEdgeMap, type EdgeMap } from "../../pixel-selection/edge-map";
import type { SelectionPlane } from "../../pixel-selection/plane";
import { preparePlaneLayer } from "../../pixel-selection/plane-layer";
import type { RasterPlaneLayer } from "../../raster/contracts";

/**
 * Edges of the plane's visible Rasters for one Magnetic Lasso gesture.
 * Layers become resident asynchronously; until then (or with no runtime
 * pixels) the map reads flat and magnetic segments run straight.
 */
export const createPlaneEdgeMap = (editor, plane: SelectionPlane): EdgeMap => {
  const runtime = editor.rasterSurface;
  let layers: RasterPlaneLayer[] | null = null;

  if (runtime?.readPlanePixels) {
    Promise.all(
      getPlaneRasterIds(editor, plane).map((nodeId) =>
        preparePlaneLayer(editor, plane, nodeId).catch(() => null)
      )
    ).then((prepared) => {
      layers = prepared.filter((layer) => layer !== null);
    });
  }

  return createEdgeMap(plane, (rect) =>
    layers && layers.length > 0
      ? runtime.readPlanePixels({ layers, plane, rect })
      : null
  );
};

/** Visible Rasters on the plane, bottom to top. */
const getPlaneRasterIds = (editor, plane: SelectionPlane): string[] =>
  editor.nodes
    .filter(
      (node) =>
        node.type === "image" &&
        editor.isNodeEffectivelyVisible(node.id) &&
        isOnPlane(editor, node, plane)
    )
    .map((node) => node.id);

const isOnPlane = (editor, node, plane: SelectionPlane) => {
  for (let current = node; current; ) {
    if (current.id === plane.id) {
      return true;
    }

    current = current.parentId ? editor.getNode(current.parentId) : null;
  }

  return false;
};
