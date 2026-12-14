import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type { RasterPlanePixels } from "../contracts";
import type { SelectionPlane } from "./plane";
import { preparePlaneLayer } from "./plane-layer";

export const samplePlane = async (
  editor: Editor,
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

const getActiveRasterId = (editor: Editor, plane: SelectionPlane) => {
  const node =
    plane.kind === "raster"
      ? editor.nodes.get(plane.id)
      : editor.nodes.activeLayerId
        ? editor.nodes.get(editor.nodes.activeLayerId)
        : null;

  return node?.type === "image" &&
    editor.nodes.isEffectivelyVisible(node.id) &&
    (plane.kind === "raster" || isOnPlane(editor, node, plane.id))
    ? node.id
    : null;
};

const getVisibleRasterIds = (
  editor: Editor,
  plane: SelectionPlane
): string[] => {
  if (plane.kind === "raster") {
    return editor.nodes.isEffectivelyVisible(plane.id) ? [plane.id] : [];
  }

  return editor.nodes.all
    .filter(
      (node: NodeDocument) =>
        node.type === "image" &&
        isOnPlane(editor, node, plane.id) &&
        editor.nodes.isEffectivelyVisible(node.id)
    )
    .map((node: NodeDocument) => node.id);
};

const isOnPlane = (editor: Editor, node: NodeDocument, planeId: string) => {
  let parentId: string | null | undefined = node.parentId;

  while (parentId) {
    if (parentId === planeId) {
      return true;
    }

    parentId = editor.nodes.get(parentId)?.parentId;
  }

  return false;
};
