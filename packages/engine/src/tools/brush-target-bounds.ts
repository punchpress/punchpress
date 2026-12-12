import type {
  ArtboardNodeDocument,
  ImageNodeDocument,
  NodeDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import { getImageNodeBounds } from "../nodes/image/image-capabilities";
import type {
  Bounds,
  BoundsEdges,
  Point,
  Size,
} from "../nodes/primitives/geometry-types";
import {
  getNodeLocalPoint,
  getNodeTransformForPinnedWorldPoint,
  getNodeWorldPoint,
} from "../nodes/primitives/rotation";
import type { RasterRect } from "../raster/contracts";

export const getImageLocalPoint = (node: ImageNodeDocument, point: Point) => {
  return getNodeLocalPoint(node, getImageNodeBounds(node), point);
};

export const getOwningFrame = (
  editor: Editor,
  node: NodeDocument | null | undefined
): ArtboardNodeDocument | null => {
  let parent: NodeDocument | null = node?.parentId
    ? editor.getNode(node.parentId)
    : null;

  while (parent) {
    if (parent.type === "artboard") {
      return parent;
    }

    parent = parent.parentId ? editor.getNode(parent.parentId) : null;
  }

  return null;
};

export const getNodeArtboardClipBounds = (
  editor: Editor,
  node: NodeDocument | null | undefined
): Bounds | null => {
  const frame = getOwningFrame(editor, node);

  if (!frame) {
    return null;
  }

  return editor.getNodeWorldBounds(frame.id) || null;
};

export const getImageLocalClipPolygon = (
  editor: Editor,
  node: ImageNodeDocument
): Point[] | null => {
  const bounds = getNodeArtboardClipBounds(editor, node);

  if (!bounds) {
    return null;
  }

  return [
    getImageLocalPoint(node, { x: bounds.minX, y: bounds.minY }),
    getImageLocalPoint(node, { x: bounds.maxX, y: bounds.minY }),
    getImageLocalPoint(node, { x: bounds.maxX, y: bounds.maxY }),
    getImageLocalPoint(node, { x: bounds.minX, y: bounds.maxY }),
  ];
};

export const getImageLocalClipBounds = (
  editor: Editor,
  node: ImageNodeDocument
): BoundsEdges | null => {
  const points = getImageLocalClipPolygon(editor, node);

  if (!points) {
    return null;
  }

  return {
    maxX: Math.max(...points.map((point) => point.x)),
    maxY: Math.max(...points.map((point) => point.y)),
    minX: Math.min(...points.map((point) => point.x)),
    minY: Math.min(...points.map((point) => point.y)),
  };
};

export const getArtboardClipSourceRect = (
  editor: Editor,
  node: NodeDocument | null | undefined
): RasterRect | null => {
  if (node?.type !== "image") {
    return null;
  }

  const clipBounds = getImageLocalClipBounds(editor, node);

  if (!clipBounds) {
    return null;
  }

  const minX = Math.max(0, Math.floor(clipBounds.minX));
  const minY = Math.max(0, Math.floor(clipBounds.minY));
  const maxX = Math.min(node.width, Math.ceil(clipBounds.maxX));
  const maxY = Math.min(node.height, Math.ceil(clipBounds.maxY));

  if (maxX <= minX || maxY <= minY) {
    return {
      height: 1,
      width: 1,
      x: Math.max(0, Math.min(node.width - 1, minX)),
      y: Math.max(0, Math.min(node.height - 1, minY)),
    };
  }

  const width = maxX - minX;
  const height = maxY - minY;

  if (
    minX === 0 &&
    minY === 0 &&
    width === node.width &&
    height === node.height
  ) {
    return null;
  }

  return {
    height,
    width,
    x: minX,
    y: minY,
  };
};

export const getImageNodeCroppedToSourceRect = <
  TNode extends NodeDocument | null | undefined,
>(
  node: TNode,
  sourceRect: RasterRect | null | undefined
): TNode => {
  if (!(node?.type === "image" && sourceRect)) {
    return node;
  }

  const pinnedWorldPoint = getNodeWorldPoint(node, getImageNodeBounds(node), {
    x: sourceRect.x,
    y: sourceRect.y,
  });
  const nextNode = {
    ...node,
    height: sourceRect.height,
    width: sourceRect.width,
  };
  const transform = getNodeTransformForPinnedWorldPoint(
    nextNode,
    getImageNodeBounds(nextNode),
    { x: 0, y: 0 },
    pinnedWorldPoint
  );

  return {
    ...nextNode,
    transform: {
      ...node.transform,
      ...transform,
    },
  } as TNode;
};

export const getRasterWritableBounds = (
  editor: Editor,
  node: NodeDocument | null | undefined
): RasterRect | null => {
  if (node?.type !== "image") {
    return null;
  }

  const clipBounds = getImageLocalClipBounds(editor, node);

  if (clipBounds) {
    return {
      height: Math.max(0, clipBounds.maxY - clipBounds.minY),
      width: Math.max(0, clipBounds.maxX - clipBounds.minX),
      x: clipBounds.minX,
      y: clipBounds.minY,
    };
  }

  const writableX = node.writableX;
  const writableY = node.writableY;
  const writableWidth = node.writableWidth;
  const writableHeight = node.writableHeight;
  const hasStoredWritableBounds =
    typeof writableX === "number" &&
    Number.isFinite(writableX) &&
    typeof writableY === "number" &&
    Number.isFinite(writableY) &&
    typeof writableWidth === "number" &&
    Number.isFinite(writableWidth) &&
    typeof writableHeight === "number" &&
    Number.isFinite(writableHeight) &&
    writableWidth > 0 &&
    writableHeight > 0;

  return {
    height: hasStoredWritableBounds ? writableHeight : node.height,
    width: hasStoredWritableBounds ? writableWidth : node.width,
    x: hasStoredWritableBounds ? writableX : 0,
    y: hasStoredWritableBounds ? writableY : 0,
  };
};

export const getRasterSurfaceBounds = (
  editor: Editor,
  node: NodeDocument | null | undefined
): RasterRect | null => {
  if (node?.type !== "image") {
    return null;
  }

  const sourceBounds = {
    height: node.baseHeight ?? node.height,
    width: node.baseWidth ?? node.width,
    x: node.baseX ?? 0,
    y: node.baseY ?? 0,
  };
  const writableBounds = getRasterWritableBounds(editor, node);

  if (!writableBounds) {
    return sourceBounds;
  }

  const x = Math.min(sourceBounds.x, writableBounds.x);
  const y = Math.min(sourceBounds.y, writableBounds.y);
  const maxX = Math.max(
    sourceBounds.x + sourceBounds.width,
    writableBounds.x + writableBounds.width
  );
  const maxY = Math.max(
    sourceBounds.y + sourceBounds.height,
    writableBounds.y + writableBounds.height
  );

  return { height: maxY - y, width: maxX - x, x, y };
};

export const getRasterSurfacePixelSize = (
  editor: Editor,
  node: NodeDocument | null | undefined
): Size | null => {
  const bounds = getRasterSurfaceBounds(editor, node);

  if (!(bounds && node?.type === "image")) {
    return null;
  }

  const sourceWidth = node.baseWidth ?? node.width;
  const sourceHeight = node.baseHeight ?? node.height;
  const scaleX = (node.pixelWidth ?? sourceWidth) / sourceWidth;
  const scaleY = (node.pixelHeight ?? sourceHeight) / sourceHeight;

  return {
    height: Math.max(1, Math.ceil(bounds.height * scaleY)),
    width: Math.max(1, Math.ceil(bounds.width * scaleX)),
  };
};

export const getRasterWritablePolygon = (
  editor: Editor,
  node: NodeDocument | null | undefined
): Point[] | null => {
  if (node?.type !== "image") {
    return null;
  }

  const framePolygon = getImageLocalClipPolygon(editor, node);

  if (framePolygon) {
    return framePolygon;
  }

  const bounds = getRasterWritableBounds(editor, node);

  if (!bounds) {
    return null;
  }

  return [
    { x: bounds.x, y: bounds.y },
    { x: bounds.x + bounds.width, y: bounds.y },
    { x: bounds.x + bounds.width, y: bounds.y + bounds.height },
    { x: bounds.x, y: bounds.y + bounds.height },
  ];
};
