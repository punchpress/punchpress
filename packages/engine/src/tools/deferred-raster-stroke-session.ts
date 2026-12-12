import type {
  RasterOperation,
  RasterPoint,
  RasterStrokeSettings,
} from "../raster/contracts";
import { getRasterStrokeReach } from "../raster/settings";
import { clipRasterSegmentToTarget } from "../raster/stroke";
import {
  type RasterTargetState,
  resolveBrushTargetState,
} from "./brush-target";
import {
  getLockedTargetProjection,
  type ManagedRasterStrokeSession,
} from "./raster-stroke-helpers";
import type { RasterStrokeSessionHost } from "./stable-raster-stroke-helpers";
import { StableRasterStrokeSession } from "./stable-raster-stroke-session";

export interface DeferredRasterStrokeSessionInput {
  operation: RasterOperation;
  point: RasterPoint;
  settings: RasterStrokeSettings;
  targetState: RasterTargetState;
  tool: RasterStrokeSessionHost;
}

export class DeferredRasterStrokeSession implements ManagedRasterStrokeSession {
  readonly preservePointerSamples = true;
  delegate: ManagedRasterStrokeSession | null = null;
  private delegateDisconnected = false;
  private lastDelegatePoint: RasterPoint | null = null;
  private operation: RasterOperation;
  private previousPoint: RasterPoint;
  private projection: ReturnType<typeof getLockedTargetProjection>;
  private settings: RasterStrokeSettings;
  private targetState: RasterTargetState;
  private tool: RasterStrokeSessionHost;

  constructor({
    operation,
    point,
    settings,
    targetState,
    tool,
  }: DeferredRasterStrokeSessionInput) {
    this.operation = operation;
    this.previousPoint = point;
    this.projection = getLockedTargetProjection(tool.editor, targetState);
    this.settings = settings;
    this.targetState = targetState;
    this.tool = tool;
    this.activate(point, point);
  }

  get ready() {
    return this.delegate?.ready || Promise.resolve();
  }

  getPresentationViewport() {
    return this.delegate?.getPresentationViewport?.() ?? null;
  }

  getCommittedDocumentNodes() {
    return (
      this.delegate?.getCommittedDocumentNodes?.() ?? this.tool.editor.nodes
    );
  }

  update({ point }: { point: RasterPoint }) {
    if (this.delegate) {
      this.forwardClippedSegment(this.previousPoint, point);
    } else {
      this.activate(this.previousPoint, point);
    }
    this.previousPoint = point;
  }

  updateBatch(inputs: readonly { point: RasterPoint }[]) {
    if (inputs.length === 0) {
      return;
    }

    let firstUnforwardedIndex = 0;

    while (!this.delegate && firstUnforwardedIndex < inputs.length) {
      this.update(inputs[firstUnforwardedIndex]);
      firstUnforwardedIndex += 1;
    }

    const remaining = inputs.slice(firstUnforwardedIndex);

    if (remaining.length > 0) {
      if (this.delegate?.updateBatch) {
        this.delegate.updateBatch(remaining);
      } else {
        for (const input of remaining) {
          this.delegate?.update(input);
        }
      }

      const lastPoint = remaining.at(-1)?.point;

      if (lastPoint) {
        this.previousPoint = lastPoint;
        this.lastDelegatePoint = lastPoint;
        this.delegateDisconnected = !this.getClippedWorldSegment(
          lastPoint,
          lastPoint
        );
      }
    }
  }

  complete({ point }: { point: RasterPoint }) {
    if (this.delegate) {
      this.forwardClippedSegment(this.previousPoint, point);
      this.previousPoint = point;
      return (
        this.delegate.completeCurrent?.() || this.delegate.complete({ point })
      );
    }

    const delegate = this.activate(this.previousPoint, point);
    this.previousPoint = point;

    if (delegate) {
      return delegate.completeCurrent?.() || delegate.complete({ point });
    }

    this.tool.clearActiveSession(this);
    return Promise.resolve();
  }

  settle() {
    this.delegate?.settle?.();
  }

  cancel() {
    this.delegate?.cancel();
    this.tool.clearActiveSession(this);
  }

  private activate(startPoint: RasterPoint, endPoint: RasterPoint) {
    if (!this.projection) {
      return null;
    }

    const clipped = clipRasterSegmentToTarget({
      end: this.projection.toTargetPoint(endPoint),
      radius: getRasterStrokeReach(this.settings),
      start: this.projection.toTargetPoint(startPoint),
      target: this.projection.target,
    });

    if (!clipped) {
      return null;
    }

    const clippedStartPoint = this.projection.toWorldPoint(clipped.start);
    const clippedEndPoint = this.projection.toWorldPoint(clipped.end);
    const node = resolveBrushTargetState(
      this.tool.editor,
      this.targetState,
      clippedStartPoint,
      this.settings
    );

    if (!node) {
      return null;
    }

    this.delegate = new StableRasterStrokeSession({
      isNewBlankTarget:
        this.targetState.kind === "create" ||
        this.targetState.kind === "materialize",
      node,
      operation: this.operation,
      point: clippedStartPoint,
      settings: this.settings,
      tool: this.tool,
    });
    this.tool.editor.notifyInteractionPreviewChanged();
    this.lastDelegatePoint = clippedStartPoint;

    if (
      clippedEndPoint.x !== clippedStartPoint.x ||
      clippedEndPoint.y !== clippedStartPoint.y
    ) {
      this.delegate.update({ point: clippedEndPoint });
    }

    this.lastDelegatePoint = clippedEndPoint;
    this.delegateDisconnected = !this.getClippedWorldSegment(
      endPoint,
      endPoint
    );
    return this.delegate;
  }

  private forwardClippedSegment(
    startPoint: RasterPoint,
    endPoint: RasterPoint
  ) {
    const clipped = this.getClippedWorldSegment(startPoint, endPoint);

    if (!clipped) {
      this.delegateDisconnected = true;
      return;
    }

    if (this.delegateDisconnected) {
      this.delegate?.restart?.({ point: clipped.start });
    } else if (
      this.lastDelegatePoint &&
      (this.lastDelegatePoint.x !== clipped.start.x ||
        this.lastDelegatePoint.y !== clipped.start.y)
    ) {
      this.delegate?.update({ point: clipped.start });
    }

    if (
      !this.lastDelegatePoint ||
      this.lastDelegatePoint.x !== clipped.end.x ||
      this.lastDelegatePoint.y !== clipped.end.y
    ) {
      this.delegate?.update({ point: clipped.end });
    }

    this.delegateDisconnected = !this.getClippedWorldSegment(
      endPoint,
      endPoint
    );
    this.lastDelegatePoint = clipped.end;
  }

  private getClippedWorldSegment(
    startPoint: RasterPoint,
    endPoint: RasterPoint
  ) {
    if (!this.projection) {
      return null;
    }

    const clipped = clipRasterSegmentToTarget({
      end: this.projection.toTargetPoint(endPoint),
      radius: getRasterStrokeReach(this.settings),
      start: this.projection.toTargetPoint(startPoint),
      target: this.projection.target,
    });

    return clipped
      ? {
          end: this.projection.toWorldPoint(clipped.end),
          start: this.projection.toWorldPoint(clipped.start),
        }
      : null;
  }
}
