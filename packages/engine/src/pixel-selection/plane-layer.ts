import type { RasterPlaneLayer } from "../raster/contracts";
import { ensureResidentRasterSurface } from "../tools/raster-stroke-runtime";
import { getPlaneToSurfaceMatrix, type SelectionPlane } from "./plane";

/**
 * Readies one image node for a masked pixel operation on a plane: its
 * Canvas is resident and no resize is pending. Null means "do nothing".
 */
export const preparePlaneLayer = async (
  editor,
  plane: SelectionPlane,
  nodeId: string
): Promise<RasterPlaneLayer | null> => {
  const node = editor.getNode(nodeId);

  if (node?.type !== "image" || editor.rasterResizeOperations.has(nodeId)) {
    return null;
  }

  const { surface } = await ensureResidentRasterSurface(editor, node);
  const planeToSurface = getPlaneToSurfaceMatrix(editor, plane, nodeId);

  if (
    !(surface && planeToSurface) ||
    editor.rasterResizeOperations.has(nodeId) ||
    editor.getNode(nodeId) !== node
  ) {
    return null;
  }

  return { opacity: node.opacity ?? 1, planeToSurface, targetId: nodeId };
};
