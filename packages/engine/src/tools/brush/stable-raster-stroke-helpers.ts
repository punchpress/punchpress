import type { ImageNodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import {
  incrementPerfCounter,
  measurePerf,
  recordPerfSpan,
} from "../../perf-hooks";
import { PERF_COUNTERS, PERF_SPANS } from "../../perf-labels";
import {
  composeRasterHistoryPatches,
  createRasterStroke,
  expandFrameRasterToDirtyRegion,
  extendResidentSurface,
  getImageLocalPoint,
  getRasterStrokeTarget,
  type ManagedRasterStrokeSession,
  type RasterHistoryPatch,
  type RasterOperation,
  type RasterPoint,
  type RasterStrokeSettings,
  type RasterSurface,
  type RasterTarget,
  unionRasterBounds,
} from "../../raster";
import { getNow, requestRasterFrame } from "./brush-runtime";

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
  const surfaceExtension = node.alphaLocked
    ? null
    : extendResidentSurface(editor, node, target.writableBounds);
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
      target: node.alphaLocked ? { ...target, alphaLocked: true } : target,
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
  revert,
  editor,
  historyMark,
  layerChange,
  node,
  operation,
  stroke,
  surfaceExtension,
  target,
}: {
  completionPoint: RasterPoint | null;
  revert: () => void;
  editor: Editor;
  historyMark: string;
  layerChange?: RasterHistoryPatch | null;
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

  if (!commit?.dirtyRegion && !commit?.patch) {
    revert();
    return commit;
  }

  const rebase =
    operation === "paint" && !node.alphaLocked
      ? expandFrameRasterToDirtyRegion(editor, node, target, commit.dirtyRegion)
      : null;
  const patch = composeRasterHistoryPatches([
    layerChange,
    surfaceExtension,
    rebase,
    commit.patch,
  ]);
  const checkpoints = editor.rasterCheckpoints;

  editor.history.commit(
    historyMark,
    patch ? checkpoints.track(node.id, patch) : undefined
  );
  checkpoints.markChanged(node.id);
  return commit;
};

export const buildPresentationViewport = (
  node: ImageNodeDocument,
  target: RasterTarget
) => {
  const visible = { height: node.height, width: node.width, x: 0, y: 0 };
  const writable = target.writableBounds ?? visible;
  return {
    bounds: target.bounds,
    clipBounds: [unionRasterBounds(visible, writable)],
    targetId: node.id,
  };
};
