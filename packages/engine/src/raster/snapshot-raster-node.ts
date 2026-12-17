import type { ImageNodeDocument } from "@punchpress/punch-schema";
import type { RasterNodeSnapshot, RasterSurfaceResolver } from "./contracts";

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
  const sourceBounds = getSourceBounds(node);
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

export const getClipboardImage = (
  runtime: Pick<
    RasterSurfaceResolver,
    "hasOriginalPixels" | "snapshotSurface"
  > | null,
  node: ImageNodeDocument
) => {
  if (node.src && runtime?.hasOriginalPixels?.(node.id, node.src)) return node;
  return withRasterSnapshot(
    node,
    runtime?.snapshotSurface?.(node.id, getSourceBounds(node))
  );
};

export const withRasterSnapshot = (
  node: ImageNodeDocument,
  snapshot: RasterNodeSnapshot | null | undefined
): ImageNodeDocument =>
  snapshot
    ? {
        ...node,
        baseHeight: snapshot.bounds.height,
        baseWidth: snapshot.bounds.width,
        baseX: snapshot.bounds.x,
        baseY: snapshot.bounds.y,
        mimeType: "image/png",
        pixelHeight: snapshot.pixelHeight,
        pixelWidth: snapshot.pixelWidth,
        src: snapshot.src,
      }
    : node;

const getSourceBounds = (node: ImageNodeDocument) => ({
  height: node.baseHeight ?? node.height,
  width: node.baseWidth ?? node.width,
  x: node.baseX ?? 0,
  y: node.baseY ?? 0,
});
