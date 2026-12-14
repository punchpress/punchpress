import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import {
  createEdgeMap,
  type EdgeMap,
  preparePlaneLayer,
  type RasterPlaneLayer,
  type SelectionPlane,
} from "../../raster";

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

const getPlaneRasterIds = (editor: Editor, plane: SelectionPlane): string[] =>
  editor.nodes.all
    .filter(
      (node: NodeDocument) =>
        node.type === "image" &&
        editor.nodes.isEffectivelyVisible(node.id) &&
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

    current = current.parentId ? editor.nodes.get(current.parentId) : null;
  }

  return false;
};
