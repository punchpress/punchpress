import type {
  ArtboardNodeDocument,
  NodeDocument,
} from "@punchpress/punch-schema";
import type { NodePatch } from "../../document/state/store/editor-store-types";
import {
  buildNodeCapabilityGeometry,
  getNodeFrameFromGeometry,
} from "../../nodes/node-capabilities";
import type {
  Bounds,
  Point,
  ResizeDirection,
  ResizeHandle,
} from "../../nodes/primitives/geometry-types";
import { clamp } from "../../nodes/primitives/math";
import type { ResizeSelectionSession } from "./transform-session-types";

const MIN_RESIZE_SCALE = 0.001;
const MAX_RESIZE_SCALE = 20;

export const getResizedArtboardNodeUpdate = (
  node: ArtboardNodeDocument | null | undefined,
  bbox: Bounds | null | undefined,
  pointCanvas: Point | null | undefined,
  {
    fromCenter = false,
    handle,
  }: { fromCenter?: boolean; handle?: ResizeHandle }
) => {
  if (!(node && bbox && pointCanvas && handle)) {
    return null;
  }

  let minX = bbox.minX;
  let maxX = bbox.maxX;
  let minY = bbox.minY;
  let maxY = bbox.maxY;

  if (fromCenter) {
    const centerX = (bbox.minX + bbox.maxX) / 2;
    const centerY = (bbox.minY + bbox.maxY) / 2;

    if (handle.endsWith("w") || handle.endsWith("e")) {
      const halfWidth = Math.max(Math.abs(pointCanvas.x - centerX), 0.5);
      minX = centerX - halfWidth;
      maxX = centerX + halfWidth;
    }

    if (handle.startsWith("n") || handle.startsWith("s")) {
      const halfHeight = Math.max(Math.abs(pointCanvas.y - centerY), 0.5);
      minY = centerY - halfHeight;
      maxY = centerY + halfHeight;
    }
  } else if (handle.endsWith("w")) {
    minX = Math.min(pointCanvas.x, bbox.maxX - 1);
  } else if (handle.endsWith("e")) {
    maxX = Math.max(pointCanvas.x, bbox.minX + 1);
  }

  if (handle.startsWith("n")) {
    minY = Math.min(pointCanvas.y, bbox.maxY - 1);
  } else if (handle.startsWith("s")) {
    maxY = Math.max(pointCanvas.y, bbox.minY + 1);
  }

  return {
    height: Math.round((maxY - minY) * 100) / 100,
    transform: {
      x: Math.round(minX * 100) / 100,
      y: Math.round(minY * 100) / 100,
    },
    width: Math.round((maxX - minX) * 100) / 100,
  };
};

export const getMirroredHandle = (
  node: NodeDocument,
  handle: ResizeHandle
): ResizeHandle => {
  const transform = "transform" in node ? node.transform : null;
  const flipX = (transform?.scaleX ?? 1) < 0;
  const flipY = (transform?.scaleY ?? 1) < 0;

  return handle.replace(/[nsew]/g, (side) => {
    if (flipY && (side === "n" || side === "s")) {
      return side === "n" ? "s" : "n";
    }

    if (flipX && (side === "e" || side === "w")) {
      return side === "e" ? "w" : "e";
    }

    return side;
  }) as ResizeHandle;
};

export const getMirroredDirection = (
  node: NodeDocument,
  direction: ResizeDirection
): ResizeDirection => {
  const transform = "transform" in node ? node.transform : null;

  return [
    direction[0] * Math.sign(transform?.scaleX ?? 1),
    direction[1] * Math.sign(transform?.scaleY ?? 1),
  ] as const;
};

const mergeNodeUpdate = <TNode extends NodeDocument>(
  node: TNode,
  nodeUpdate: NodePatch
): TNode => {
  const baseTransform = "transform" in node ? node.transform : undefined;

  return {
    ...node,
    ...nodeUpdate,
    ...(baseTransform
      ? {
          transform: {
            ...baseTransform,
            ...(nodeUpdate.transform || {}),
          },
        }
      : {}),
  };
};

export const getShapeBoxResizePreview = (
  baseNode: NodeDocument | null | undefined,
  nodeUpdate: NodePatch | null | undefined
) => {
  if (!(baseNode && nodeUpdate)) {
    return null;
  }

  const previewNode = mergeNodeUpdate(baseNode, nodeUpdate);
  const geometry = buildNodeCapabilityGeometry(previewNode);

  return {
    renderFrame: getNodeFrameFromGeometry(previewNode, geometry, "render"),
    transformFrame: getNodeFrameFromGeometry(
      previewNode,
      geometry,
      "transform"
    ),
  };
};

export const getPointerResizeScale = (
  session: ResizeSelectionSession,
  pointCanvas: Point | undefined,
  fromCenter: boolean
) => {
  const centerCanvas = "centerCanvas" in session ? session.centerCanvas : null;
  const anchorCanvas = "anchorCanvas" in session ? session.anchorCanvas : null;
  const pivot = fromCenter ? centerCanvas : anchorCanvas;
  const start = session.startPointCanvas;

  if (!(pointCanvas && start && pivot)) {
    return null;
  }

  const startDistance = Math.hypot(start.x - pivot.x, start.y - pivot.y);

  if (startDistance < 1e-6) {
    return null;
  }

  return clamp(
    Math.hypot(pointCanvas.x - pivot.x, pointCanvas.y - pivot.y) /
      startDistance,
    MIN_RESIZE_SCALE,
    MAX_RESIZE_SCALE
  );
};

export const getScaledFixedAnchor = (
  session: { anchorCanvas: Point; centerCanvas?: Point },
  scale: number,
  fromCenter: boolean
) => {
  const { anchorCanvas, centerCanvas } = session;

  if (!(fromCenter && centerCanvas)) {
    return anchorCanvas;
  }

  return {
    x: centerCanvas.x + (anchorCanvas.x - centerCanvas.x) * scale,
    y: centerCanvas.y + (anchorCanvas.y - centerCanvas.y) * scale,
  };
};
