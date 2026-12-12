import type {
  ImageNodeDocument,
  TransformDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import type {
  Bounds,
  Point,
  ResizeHandle,
  Size,
} from "../nodes/primitives/geometry-types";
import { MAX_RASTER_CROP_AREA, MAX_RASTER_CROP_DIMENSION } from "./crop";

export interface RequestedRasterSize {
  height?: number;
  width?: number;
}

export const getTargetRasterSize = (
  editor: Editor,
  node: ImageNodeDocument,
  requested: RequestedRasterSize
): Size | null => {
  const requestedWidth =
    typeof requested.width === "number" && Number.isFinite(requested.width)
      ? clampDimension(requested.width)
      : null;
  const requestedHeight =
    typeof requested.height === "number" && Number.isFinite(requested.height)
      ? clampDimension(requested.height)
      : null;

  if (!(requestedWidth || requestedHeight)) {
    return null;
  }

  if (!editor.isRasterAspectRatioLocked(node.id)) {
    return {
      height: requestedHeight ?? Math.max(1, Math.round(node.height)),
      width: requestedWidth ?? Math.max(1, Math.round(node.width)),
    };
  }

  if (requestedWidth) {
    return {
      height: Math.max(
        1,
        Math.round((node.height * requestedWidth) / node.width)
      ),
      width: requestedWidth,
    };
  }

  const height = requestedHeight as number;

  return {
    height,
    width: clampDimension((node.width * height) / node.height),
  };
};

export const constrainRasterTargetSize = (
  editor: Editor,
  node: ImageNodeDocument,
  requested: RequestedRasterSize,
  targetSize: Size,
  currentPixelSize: Size
): Size => {
  const predicted = {
    height: Math.max(
      1,
      Math.round((currentPixelSize.height * targetSize.height) / node.height)
    ),
    width: Math.max(
      1,
      Math.round((currentPixelSize.width * targetSize.width) / node.width)
    ),
  };

  if (
    predicted.width <= MAX_RASTER_CROP_DIMENSION &&
    predicted.height <= MAX_RASTER_CROP_DIMENSION &&
    predicted.width * predicted.height <= MAX_RASTER_CROP_AREA
  ) {
    return targetSize;
  }

  const requestedBoth =
    Number.isFinite(requested.width) && Number.isFinite(requested.height);

  if (editor.isRasterAspectRatioLocked(node.id) || requestedBoth) {
    const scale = Math.min(
      1,
      MAX_RASTER_CROP_DIMENSION / predicted.width,
      MAX_RASTER_CROP_DIMENSION / predicted.height,
      Math.sqrt(MAX_RASTER_CROP_AREA / (predicted.width * predicted.height))
    );

    return enforcePixelLimits(
      node,
      {
        height: Math.max(1, Math.floor(targetSize.height * scale)),
        width: Math.max(1, Math.floor(targetSize.width * scale)),
      },
      currentPixelSize
    );
  }

  if (Number.isFinite(requested.width)) {
    const maxPixelWidth = Math.min(
      MAX_RASTER_CROP_DIMENSION,
      Math.floor(MAX_RASTER_CROP_AREA / predicted.height)
    );

    return enforcePixelLimits(
      node,
      {
        height: targetSize.height,
        width: Math.max(
          1,
          Math.floor((node.width * maxPixelWidth) / currentPixelSize.width)
        ),
      },
      currentPixelSize
    );
  }

  const maxPixelHeight = Math.min(
    MAX_RASTER_CROP_DIMENSION,
    Math.floor(MAX_RASTER_CROP_AREA / predicted.width)
  );

  return enforcePixelLimits(
    node,
    {
      height: Math.max(
        1,
        Math.floor((node.height * maxPixelHeight) / currentPixelSize.height)
      ),
      width: targetSize.width,
    },
    currentPixelSize
  );
};

const enforcePixelLimits = (
  node: ImageNodeDocument,
  targetSize: Size,
  currentPixelSize: Size
): Size => {
  const nextSize = { ...targetSize };
  let predicted = getPredictedPixelSize(node, nextSize, currentPixelSize);

  if (predicted.width > MAX_RASTER_CROP_DIMENSION) {
    nextSize.width = getGeometryLimit(
      node.width,
      currentPixelSize.width,
      MAX_RASTER_CROP_DIMENSION
    );
  }

  if (predicted.height > MAX_RASTER_CROP_DIMENSION) {
    nextSize.height = getGeometryLimit(
      node.height,
      currentPixelSize.height,
      MAX_RASTER_CROP_DIMENSION
    );
  }

  predicted = getPredictedPixelSize(node, nextSize, currentPixelSize);

  if (predicted.width * predicted.height <= MAX_RASTER_CROP_AREA) {
    return nextSize;
  }

  if (predicted.width >= predicted.height) {
    nextSize.width = getGeometryLimit(
      node.width,
      currentPixelSize.width,
      Math.floor(MAX_RASTER_CROP_AREA / predicted.height)
    );
  } else {
    nextSize.height = getGeometryLimit(
      node.height,
      currentPixelSize.height,
      Math.floor(MAX_RASTER_CROP_AREA / predicted.width)
    );
  }

  return nextSize;
};

const getPredictedPixelSize = (
  node: ImageNodeDocument,
  targetSize: Size,
  currentPixelSize: Size
): Size => ({
  height: Math.max(
    1,
    Math.round((currentPixelSize.height * targetSize.height) / node.height)
  ),
  width: Math.max(
    1,
    Math.round((currentPixelSize.width * targetSize.width) / node.width)
  ),
});

const getGeometryLimit = (
  geometrySize: number,
  pixelSize: number,
  pixelLimit: number
) =>
  Math.max(
    1,
    Math.floor(((pixelLimit + 0.499_999) * geometrySize) / pixelSize)
  );

const clampDimension = (value: number) =>
  Math.min(MAX_RASTER_CROP_DIMENSION, Math.max(1, Math.round(value)));

export const areTransformsEqual = (
  left: TransformDocument,
  right: TransformDocument
) => {
  const leftRecord = left as Record<string, unknown>;
  const rightRecord = right as Record<string, unknown>;
  const keys = new Set([
    ...Object.keys(leftRecord),
    ...Object.keys(rightRecord),
  ]);

  return [...keys].every((key) => leftRecord[key] === rightRecord[key]);
};

export const getOppositeHandlePoint = (
  bounds: Bounds,
  handle: ResizeHandle | string
): Point => {
  const centerX = bounds.width / 2;
  const centerY = bounds.height / 2;

  switch (handle) {
    case "e":
      return { x: 0, y: centerY };
    case "n":
      return { x: centerX, y: bounds.height };
    case "ne":
      return { x: 0, y: bounds.height };
    case "nw":
      return { x: bounds.width, y: bounds.height };
    case "s":
      return { x: centerX, y: 0 };
    case "se":
      return { x: 0, y: 0 };
    case "sw":
      return { x: bounds.width, y: 0 };
    case "w":
      return { x: bounds.width, y: centerY };
    default:
      return { x: 0, y: 0 };
  }
};
