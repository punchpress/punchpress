import type { ImageNodeDocument } from "@punchpress/punch-schema";
import {
  incrementPerfCounter,
  measurePerf,
  recordPerfSpan,
} from "../document/perf/perf-hooks";
import { PERF_COUNTERS, PERF_SPANS } from "../document/perf/perf-labels";
import type { Editor } from "../editor";
import type {
  RasterHistoryPatch,
  RasterOperation,
  RasterPoint,
  RasterStrokeSettings,
  RasterSurface,
  RasterTarget,
} from "../raster/contracts";
import { getRasterStrokeReach } from "../raster/settings";
import { createRasterStroke } from "../raster/stroke";
import { getNow, requestRasterFrame } from "./brush-runtime";
import { getImageLocalPoint } from "./brush-target";
import {
  composeRasterHistoryPatches,
  expandFrameRasterToDirtyRegion,
} from "./raster-stroke-expansion";
import {
  getRasterStrokeTarget,
  type ManagedRasterStrokeSession,
  unionRasterBounds,
} from "./raster-stroke-helpers";
import { extendResidentSurface } from "./raster-surface-extension";

export interface RasterStrokeSessionHost {
  readonly editor: Editor;
  clearActiveSession(session: ManagedRasterStrokeSession): void;
}

export const resolveImmediateRasterSurface = ({
  editor,
  isNewBlankTarget,
  node,
  target,
}: {
  editor: Editor;
  isNewBlankTarget: boolean;
  node: ImageNodeDocument;
  target: RasterTarget;
}): {
  surface: RasterSurface | null;
  surfaceExtension: RasterHistoryPatch | null;
  target: RasterTarget;
} => {
  const surfaceExtension = extendResidentSurface(
    editor,
    node,
    target.writableBounds
  );
  let nextTarget = target;

  if (surfaceExtension) {
    nextTarget = getRasterStrokeTarget(editor, node);
  }

  const runtime = editor.rasterSurface;
  const existing = runtime?.resolveSurface?.(nextTarget) || null;

  if (existing) {
    return {
      surface: existing,
      surfaceExtension,
      target: nextTarget,
    };
  }

  if (!(isNewBlankTarget && runtime?.createBlankSurface)) {
    return {
      surface: null,
      surfaceExtension,
      target: nextTarget,
    };
  }

  const created = runtime.createBlankSurface({
    bounds: nextTarget.bounds,
    height: nextTarget.pixelSize.height,
    id: node.id,
    sourceBounds: {
      height: node.baseHeight ?? node.height,
      width: node.baseWidth ?? node.width,
      x: node.baseX ?? 0,
      y: node.baseY ?? 0,
    },
    src: node.src,
    width: nextTarget.pixelSize.width,
  });

  if (created) {
    nextTarget = getRasterStrokeTarget(editor, node);
  }

  return {
    surface: created || null,
    surfaceExtension,
    target: nextTarget,
  };
};

export const includePresentationPointBounds = ({
  currentBounds,
  node,
  point,
  settings,
  target,
}: {
  currentBounds: RasterTarget["bounds"] | null;
  node: ImageNodeDocument;
  point: RasterPoint;
  settings: RasterStrokeSettings;
  target: RasterTarget;
}): RasterTarget["bounds"] | null => {
  const localPoint = getImageLocalPoint(node, point);
  const radius = getRasterStrokeReach(settings);
  const bounds = target.writableBounds ?? target.bounds;
  const minX = Math.max(bounds.x, localPoint.x - radius);
  const minY = Math.max(bounds.y, localPoint.y - radius);
  const maxX = Math.min(bounds.x + bounds.width, localPoint.x + radius);
  const maxY = Math.min(bounds.y + bounds.height, localPoint.y + radius);

  if (maxX <= minX || maxY <= minY) {
    return null;
  }

  const pointBounds = {
    height: maxY - minY,
    width: maxX - minX,
    x: minX,
    y: minY,
  };
  const nextBounds = currentBounds
    ? unionRasterBounds(currentBounds, pointBounds)
    : pointBounds;

  if (
    currentBounds &&
    nextBounds.x === currentBounds.x &&
    nextBounds.y === currentBounds.y &&
    nextBounds.width === currentBounds.width &&
    nextBounds.height === currentBounds.height
  ) {
    return null;
  }

  return nextBounds;
};

export const startPreparedRasterStroke = ({
  editor,
  node,
  operation,
  pendingPoints,
  settings,
  startedAt,
  surface,
  target,
}: {
  editor: Editor;
  node: ImageNodeDocument;
  operation: RasterOperation;
  pendingPoints: readonly RasterPoint[];
  settings: RasterStrokeSettings;
  startedAt: number;
  surface: RasterSurface;
  target: RasterTarget;
}) => {
  const [firstPoint, ...remainingPoints] = pendingPoints;

  if (!firstPoint) {
    return null;
  }

  const lagMs = Math.max(0, getNow() - startedAt);
  const lagFrames = lagMs > 16.7 ? Math.floor(lagMs / 16.667) : 0;
  if (lagFrames > 0) {
    incrementPerfCounter(PERF_COUNTERS.rasterStrokeVisualLagFrames, lagFrames);
  }

  const stroke = measurePerf(PERF_SPANS.rasterStrokeBegin, () =>
    createRasterStroke({
      operation,
      point: getImageLocalPoint(node, firstPoint),
      selection: editor.pixelSelection.getStrokeSelection(node.id) ?? undefined,
      settings,
      surface,
      target,
    })
  );

  if (remainingPoints.length > 0) {
    stroke.append(
      remainingPoints.map((point) => getImageLocalPoint(node, point))
    );
  }

  requestRasterFrame(() => {
    const paintedAt = getNow();
    recordPerfSpan({
      depth: 0,
      durationMs: Math.max(0, paintedAt - startedAt),
      endMs: paintedAt,
      label: PERF_SPANS.rasterStrokeFirstVisiblePaint,
      startMs: startedAt,
    });
  });

  return stroke;
};

export const commitPreparedRasterStroke = ({
  completionPoint,
  discardSurfaceExtension,
  editor,
  historyMark,
  node,
  operation,
  stroke,
  surfaceExtension,
  target,
}: {
  completionPoint: RasterPoint | null;
  discardSurfaceExtension: () => void;
  editor: Editor;
  historyMark: string | null;
  node: ImageNodeDocument;
  operation: RasterOperation;
  stroke: ReturnType<typeof createRasterStroke>;
  surfaceExtension: RasterHistoryPatch | null;
  target: RasterTarget;
}) => {
  if (completionPoint) {
    stroke.append([getImageLocalPoint(node, completionPoint)]);
  }

  const commit = measurePerf(PERF_SPANS.rasterStrokePointerRelease, () =>
    stroke.commit()
  );

  if (!commit?.patch) {
    discardSurfaceExtension();
  }

  if (!commit) {
    return null;
  }

  const rebase =
    operation === "paint"
      ? expandFrameRasterToDirtyRegion(editor, node, target, commit.dirtyRegion)
      : null;
  const patch = composeRasterHistoryPatches([
    surfaceExtension,
    rebase,
    commit.patch,
  ]);
  const checkpoints = editor.rasterCheckpoints;

  if (historyMark) {
    editor.commitHistoryStep(
      historyMark,
      patch ? checkpoints.track(node.id, patch) : undefined
    );
  }
  checkpoints.markChanged(node.id);
  return commit;
};

export const buildPresentationViewport = (
  node: ImageNodeDocument,
  target: RasterTarget,
  presentationDirtyBounds: RasterTarget["bounds"] | null
) => ({
  bounds: target.bounds,
  clipBounds: [
    { height: node.height, width: node.width, x: 0, y: 0 },
    ...(presentationDirtyBounds ? [presentationDirtyBounds] : []),
  ],
  targetId: node.id,
});
