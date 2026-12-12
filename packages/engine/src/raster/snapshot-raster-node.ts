import type { ImageNodeDocument } from "@punchpress/punch-schema";
import type { RasterRect } from "./contracts";

export interface RasterNodeSnapshot {
  // Node-local rect the encoded pixels cover; becomes the node's base bounds.
  bounds: RasterRect;
  pixelHeight: number;
  pixelWidth: number;
  src: string;
}

// Encodes a raster node's resident surface (committed pixels only). Null
// when the node has no resident surface, so its asset is already current.
export const snapshotRasterNode = async (
  editor: {
    rasterSurface?: {
      getSurfaceGeometry?: (
        nodeId: string,
        sourceBounds: RasterRect
      ) => { bounds?: RasterRect } | null | undefined;
      snapshotSurfaceAsync?: (
        nodeId: string,
        bounds: RasterRect,
        sourceBounds: RasterRect
      ) => Promise<{
        pixelHeight: number;
        pixelWidth: number;
        src: string;
      } | null>;
    } | null;
  },
  node: ImageNodeDocument
): Promise<RasterNodeSnapshot | null> => {
  const sourceBounds = {
    height: node.baseHeight ?? node.height,
    width: node.baseWidth ?? node.width,
    x: node.baseX ?? 0,
    y: node.baseY ?? 0,
  };
  const bounds =
    editor.rasterSurface?.getSurfaceGeometry?.(node.id, sourceBounds)?.bounds ??
    sourceBounds;
  const snapshot = await editor.rasterSurface?.snapshotSurfaceAsync?.(
    node.id,
    bounds,
    sourceBounds
  );

  return snapshot
    ? {
        bounds,
        pixelHeight: snapshot.pixelHeight,
        pixelWidth: snapshot.pixelWidth,
        src: snapshot.src,
      }
    : null;
};
