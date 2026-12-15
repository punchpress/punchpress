import type { ImageNodeDocument } from "@punchpress/punch-schema";
import type { RasterRect, RasterSurfaceResolver } from "./contracts";

export interface RasterNodeSnapshot {
  bounds: RasterRect;
  pixelHeight: number;
  pixelWidth: number;
  src: string;
}

export const snapshotRasterNode = async (
  editor: {
    rasterSurface?: Pick<
      RasterSurfaceResolver,
      "getSurfaceGeometry" | "snapshotSurfaceAsync"
    > | null;
  },
  node: ImageNodeDocument,
  purpose: "document" | "checkpoint"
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
    sourceBounds,
    purpose
  );

  return snapshot
    ? {
        bounds: snapshot.bounds ?? bounds,
        pixelHeight: snapshot.pixelHeight,
        pixelWidth: snapshot.pixelWidth,
        src: snapshot.src,
      }
    : null;
};
