import type { ImageNodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import {
  type Bounds,
  buildNodeCapabilityGeometry,
  getFromCenterPointer,
  getImageNodeBounds,
  getLocalBoundsCenter,
  getNodeFrameFromGeometry,
  getNodeLocalPoint,
  getNodeTransformForPinnedWorldPoint,
  getNodeWorldCenter,
  getScaledImageNodeUpdate,
  type Point,
  type ResizeHandle,
} from "../nodes";
import { getOppositeHandlePoint } from "./resize-math";

export const getRasterBoxResizeUpdate = (
  editor: Editor,
  node: ImageNodeDocument | null | undefined,
  bounds: Bounds,
  anchorCanvas: Point | null | undefined,
  pointCanvas: Point | null | undefined,
  handle: ResizeHandle | null | undefined,
  {
    fromCenter = false,
    preserveAspectRatio = false,
  }: { fromCenter?: boolean; preserveAspectRatio?: boolean } = {}
): ImageNodeDocument | null => {
  if (!(node?.type === "image" && anchorCanvas && pointCanvas && handle)) {
    return null;
  }

  const rawPointer = getNodeLocalPoint(node, bounds, pointCanvas);
  const pointer = fromCenter
    ? getFromCenterPointer(bounds, rawPointer, handle)
    : rawPointer;
  let width = node.width;
  let height = node.height;

  if (handle.endsWith("w")) {
    width = Math.max(1, node.width - pointer.x);
  } else if (handle.endsWith("e")) {
    width = Math.max(1, pointer.x);
  }

  if (handle.startsWith("n")) {
    height = Math.max(1, node.height - pointer.y);
  } else if (handle.startsWith("s")) {
    height = Math.max(1, pointer.y);
  }

  if (preserveAspectRatio || editor.raster.isAspectRatioLocked(node.id)) {
    const horizontalScale = width / node.width;
    const verticalScale = height / node.height;
    const scale =
      handle.length === 1
        ? handle === "e" || handle === "w"
          ? horizontalScale
          : verticalScale
        : Math.max(horizontalScale, verticalScale);

    width = node.width * scale;
    height = node.height * scale;
  }

  width = Math.max(1, Math.round(width));
  height = Math.max(1, Math.round(height));
  const scaleX = width / node.width;
  const scaleY = height / node.height;
  const nextNode: ImageNodeDocument = {
    ...node,
    ...getScaledImageNodeUpdate(node, scaleX, scaleY),
    height,
    width,
  };
  const nextBounds = getImageNodeBounds(nextNode);
  const anchorLocal = fromCenter
    ? getLocalBoundsCenter(nextBounds)
    : getOppositeHandlePoint(nextBounds, handle);

  return {
    ...nextNode,
    transform: {
      ...node.transform,
      ...getNodeTransformForPinnedWorldPoint(
        nextNode,
        nextBounds,
        anchorLocal,
        fromCenter ? getNodeWorldCenter(node, bounds) : anchorCanvas
      ),
    },
  };
};

export const setResizePreview = (editor: Editor, node: ImageNodeDocument) => {
  const geometry = buildNodeCapabilityGeometry(node);
  const renderFrame = getNodeFrameFromGeometry(node, geometry, "render");
  const transformFrame = getNodeFrameFromGeometry(node, geometry, "transform");

  if (!(renderFrame && transformFrame)) {
    return;
  }

  editor.selection.preview.setDrag({
    effectiveNodeIdSet: new Set([node.id]),
    nodeIdSet: new Set([node.id]),
    nodeIds: [node.id],
    resize: {
      frame: renderFrame,
      nodeUpdate: {
        baseHeight: node.baseHeight,
        baseWidth: node.baseWidth,
        baseX: node.baseX,
        baseY: node.baseY,
        height: node.height,
        transform: node.transform,
        width: node.width,
      },
      transformFrame,
    },
  });
};
