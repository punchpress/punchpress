import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type { RasterPlaneLayer } from "../../raster/contracts";
import {
  createEdgeMap,
  type EdgeMap,
} from "../../raster/pixel-selection/edge-map";
import type { SelectionPlane } from "../../raster/pixel-selection/plane";
import { preparePlaneLayer } from "../../raster/pixel-selection/plane-layer";

/**
 * Edges of the plane's visible Rasters for one Magnetic Lasso gesture.
 * Layers become resident asynchronously; until then (or with no runtime
 * pixels) the map reads flat and magnetic segments run straight.
 */
export const createPlaneEdgeMap = (
  editor: Editor,
  plane: SelectionPlane
): EdgeMap => {
  const readPlanePixels = editor.rasterSurface?.readPlanePixels;
  let layers: RasterPlaneLayer[] | null = null;

  if (readPlanePixels) {
    void Promise.all(
      getPlaneRasterIds(editor, plane).map((nodeId) =>
        preparePlaneLayer(editor, plane, nodeId)
      )
    ).then((prepared) => {
      layers = prepared.filter((layer) => layer !== null);
    });
  }

  return createEdgeMap(plane, (rect) =>
    readPlanePixels && layers && layers.length > 0
      ? readPlanePixels({ layers, plane, rect })
      : null
  );
};

/** Visible Rasters on the plane, bottom to top. */
const getPlaneRasterIds = (editor: Editor, plane: SelectionPlane): string[] =>
  editor.nodes
    .filter(
      (node: NodeDocument) =>
        node.type === "image" &&
        editor.isNodeEffectivelyVisible(node.id) &&
        isOnPlane(editor, node, plane)
    )
    .map((node: NodeDocument) => node.id);

const isOnPlane = (
  editor: Editor,
  node: NodeDocument,
  plane: SelectionPlane
) => {
  for (let current: NodeDocument | null = node; current;) {
    if (current.id === plane.id) {
      return true;
    }

    current = current.parentId ? editor.getNode(current.parentId) : null;
  }

  return false;
};
