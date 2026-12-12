import type { ImageNodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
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
  editor: Editor,
  plane: SelectionPlane,
  nodeId: string
): Promise<RasterPlaneLayer | null> => {
  const node = editor.getNode(nodeId);

  if (node?.type !== "image" || editor.rasterResizeOperations.has(nodeId)) {
    return null;
  }

  const bounds =
    getResidentBounds(editor, node) ?? (await loadResidentBounds(editor, node));
  const planeToSurface = getPlaneToSurfaceMatrix(editor, plane, nodeId);

  if (
    !(bounds && planeToSurface) ||
    editor.rasterResizeOperations.has(nodeId) ||
    editor.getNode(nodeId) !== node
  ) {
    return null;
  }

  return {
    bounds,
    opacity: node.opacity ?? 1,
    planeToSurface,
    targetId: nodeId,
    visibleBounds: { height: node.height, width: node.width, x: 0, y: 0 },
  };
};

// A resident Canvas may hold unsaved pixels and predate the node's latest
// move or growth, so it is read through its own geometry, never replaced.
const getResidentBounds = (editor: Editor, node: ImageNodeDocument) =>
  editor.rasterSurface?.getSurfaceGeometry?.(node.id, {
    height: node.baseHeight ?? node.height,
    width: node.baseWidth ?? node.width,
    x: node.baseX ?? 0,
    y: node.baseY ?? 0,
  })?.bounds ?? null;

const loadResidentBounds = async (editor: Editor, node: ImageNodeDocument) => {
  const resident = await ensureResidentRasterSurface(editor, node).catch(
    (error) => {
      console.warn(
        `Skipping layer ${node.id}: its pixels failed to load.`,
        error
      );
      return null;
    }
  );

  return resident?.surface
    ? (getResidentBounds(editor, node) ?? resident.target.bounds)
    : null;
};
