import type { ImageNodeDocument, NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import { getImageNodeBounds } from "../nodes/image/image-capabilities";
import type { Point } from "../nodes/primitives/geometry-types";
import { getNodeWorldPoint } from "../nodes/primitives/rotation";
import type {
  RasterPoint,
  RasterRect,
  RasterTarget,
} from "../raster/contracts";
import {
  getImageLocalPoint,
  getRasterSurfaceBounds,
  getRasterSurfacePixelSize,
  getRasterWritableBounds,
  getRasterWritablePolygon,
  type RasterTargetState,
} from "./brush-target";
import { containsRasterBounds } from "./raster-surface-extension";

export type RasterStrokeRuntimeSession = {
  readonly preservePointerSamples?: boolean;
  readonly ready?: Promise<unknown>;
  cancel: () => void;
  complete: (input: { point: RasterPoint }) => Promise<unknown> | unknown;
  settle?: () => void;
  update: (input: { point: RasterPoint }) => void;
};

export type ManagedRasterStrokeSession = RasterStrokeRuntimeSession & {
  readonly requiresFiniteInputClipping?: boolean;
  completeCurrent?: () => Promise<unknown> | unknown;
  getCommittedDocumentNodes?: () => readonly NodeDocument[];
  getPresentationViewport?: () => {
    bounds: RasterTarget["bounds"];
    clipBounds: readonly RasterTarget["bounds"][];
    targetId: string;
  } | null;
  restart?: (input: { point: RasterPoint }) => void;
  updateBatch?: (inputs: readonly { point: RasterPoint }[]) => void;
};

export const recordRasterDebugEvent = (
  event: string,
  payload: Record<string, unknown> = {}
) => {
  const capture = (
    globalThis as {
      __PUNCHPRESS_RASTER_DEBUG__?: {
        record?: (event: string, payload?: Record<string, unknown>) => void;
      };
    }
  ).__PUNCHPRESS_RASTER_DEBUG__;

  capture?.record?.(`brush.${event}`, payload);
};

export const getRasterStrokeTarget = (
  editor: Editor,
  node: ImageNodeDocument
): RasterTarget => {
  const writableBounds = getRasterWritableBounds(editor, node);
  const writablePolygon = getRasterWritablePolygon(editor, node);
  const sourceBounds = {
    height: node.baseHeight ?? node.height,
    width: node.baseWidth ?? node.width,
    x: node.baseX ?? 0,
    y: node.baseY ?? 0,
  };
  const resolvedSurfaceGeometry = editor.rasterSurface?.getSurfaceGeometry?.(
    node.id,
    sourceBounds
  );
  const surfaceGeometry =
    resolvedSurfaceGeometry &&
    (!writableBounds ||
      containsRasterBounds(resolvedSurfaceGeometry.bounds, writableBounds))
      ? resolvedSurfaceGeometry
      : null;
  const bounds =
    surfaceGeometry?.bounds ??
    getRasterSurfaceBounds(editor, node) ??
    sourceBounds;

  return {
    bounds,
    id: node.id,
    pixelSize: surfaceGeometry?.pixelSize ??
      getRasterSurfacePixelSize(editor, node) ?? {
        height: Math.max(1, Math.ceil(bounds.height)),
        width: Math.max(1, Math.ceil(bounds.width)),
      },
    ...(writableBounds ? { writableBounds } : {}),
    ...(writablePolygon ? { writablePolygon } : {}),
  };
};

export const ensureResidentRasterSurface = async (
  editor: Editor,
  node: ImageNodeDocument,
  target: RasterTarget = getRasterStrokeTarget(editor, node)
) => {
  const runtime = editor.rasterSurface;
  const surface = runtime?.resolveSurface?.(target);

  if (surface || !runtime?.ensureSurface) {
    return { surface: surface || null, target };
  }

  await runtime.ensureSurface({
    authoritative: true,
    bounds: target.bounds,
    height: target.pixelSize.height,
    id: node.id,
    sourceBounds: {
      height: node.baseHeight ?? node.height,
      width: node.baseWidth ?? node.width,
      x: node.baseX ?? 0,
      y: node.baseY ?? 0,
    },
    src: node.src,
    width: target.pixelSize.width,
  });
  const nextTarget = getRasterStrokeTarget(editor, node);

  return {
    surface: runtime.resolveSurface?.(nextTarget) || null,
    target: nextTarget,
  };
};

export const unionRasterBounds = (
  first: RasterRect,
  second: RasterRect
): RasterRect => {
  const x = Math.min(first.x, second.x);
  const y = Math.min(first.y, second.y);
  const maxX = Math.max(first.x + first.width, second.x + second.width);
  const maxY = Math.max(first.y + first.height, second.y + second.height);

  return { height: maxY - y, width: maxX - x, x, y };
};

export const getLockedTargetProjection = (
  editor: Editor,
  targetState: RasterTargetState
) => {
  if (!targetState.enabled || targetState.kind === "mask") {
    return null;
  }

  if (targetState.kind === "existing") {
    const node = editor.getNode(targetState.nodeId);

    if (node?.type !== "image") {
      return null;
    }

    const bounds = getImageNodeBounds(node);

    return {
      target: getRasterStrokeTarget(editor, node),
      toTargetPoint: (point: Point) => getImageLocalPoint(node, point),
      toWorldPoint: (point: Point) => getNodeWorldPoint(node, bounds, point),
    };
  }

  const frame = editor.getNode(targetState.frameId);
  const bounds = frame ? editor.getNodeWorldBounds(frame.id) : null;

  if (!(frame?.type === "artboard" && bounds)) {
    return null;
  }

  return {
    target: {
      bounds: {
        height: bounds.height,
        width: bounds.width,
        x: bounds.minX,
        y: bounds.minY,
      },
      id: frame.id,
      pixelSize: {
        height: Math.max(1, Math.ceil(bounds.height)),
        width: Math.max(1, Math.ceil(bounds.width)),
      },
    },
    toTargetPoint: (point: Point) => point,
    toWorldPoint: (point: Point) => point,
  };
};

export const makeRasterSessionIdempotent = <
  Session extends ManagedRasterStrokeSession,
>(
  session: Session
): Session => {
  const cancel = session.cancel.bind(session);
  const complete = session.complete.bind(session);
  const update = session.update.bind(session);
  const updateBatch = session.updateBatch?.bind(session);
  const settle = session.settle?.bind(session);
  let completion: Promise<unknown> = Promise.resolve();
  let state: "active" | "cancelled" | "completed" = "active";

  session.cancel = () => {
    if (state === "active") {
      state = "cancelled";
      cancel();
    }
  };
  session.complete = (input) => {
    if (state !== "active") {
      return completion;
    }
    state = "completed";
    const result = complete(input);
    completion = Promise.resolve(result);
    return result;
  };
  session.update = (input) => {
    if (state === "active") {
      update(input);
    }
  };
  if (updateBatch) {
    session.updateBatch = (inputs) => {
      if (state === "active") {
        updateBatch(inputs);
      }
    };
  }
  if (settle) {
    session.settle = () => {
      if (state === "active") {
        settle();
      }
    };
  }
  return session;
};
