import type { RasterPlaneLayer } from "../raster/contracts";
import { ensureResidentRasterSurface } from "../tools/raster-stroke-runtime";
import { getPlaneToSurfaceMatrix, type SelectionPlane } from "./plane";

/**
 * Readies one image node for a masked pixel operation on a plane: its
 * Canvas is resident and no resize is pending. Null means "do nothing",
 * including when the layer's pixels fail to decode (reported, then
 * skipped, so one bad layer never sinks a multi-layer read).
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

  const resident = await ensureResidentRasterSurface(editor, node).catch(
    (error) => {
      console.warn(
        `Skipping layer ${nodeId}: its pixels failed to load.`,
        error
      );
      return null;
    }
  );
  const surface = resident?.surface;
  const target = resident?.target;
  const planeToSurface = getPlaneToSurfaceMatrix(editor, plane, nodeId);

  if (
    !(surface && target && planeToSurface) ||
    editor.rasterResizeOperations.has(nodeId) ||
    editor.getNode(nodeId) !== node
  ) {
    return null;
  }

  return {
    bounds: target.bounds,
    opacity: node.opacity ?? 1,
    planeToSurface,
    targetId: nodeId,
    visibleBounds: { height: node.height, width: node.width, x: 0, y: 0 },
  };
};
