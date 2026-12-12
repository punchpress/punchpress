import type { RasterPoint } from "../../raster/contracts";
import type { EdgeMap } from "../../raster/pixel-selection/edge-map";
import {
  snapToEdge,
  traceLiveWire,
} from "../../raster/pixel-selection/live-wire";
import { planeToWorldPoint } from "../../raster/pixel-selection/plane";
import { StateNode } from "../state-node";
import {
  constrainTo45,
  extendLassoPath,
  getLassoEnd,
  getLassoStart,
  type LassoPath,
  removeLastLassoAnchor,
  startLassoPath,
  toOpenSvgPath,
} from "./lasso-path";
import {
  finishLasso,
  type LassoOwner,
  type LassoPathEntry,
  showLassoPreview,
} from "./lasso-states";
import { createPlaneEdgeMap } from "./plane-edge-map";
import {
  isSelectionDrag,
  type SelectionPointerDown,
  type SelectionPointerUpdate,
  toGesturePlanePoint,
} from "./selection-gesture";

/** Screen px around the first point where a click closes the path. */
const CLOSE_RADIUS_PX = 8;
const DOUBLE_CLICK_MS = 500;
const DOUBLE_CLICK_RADIUS_PX = 4;

/** Keys the path owns, by `KeyboardEvent.code`. */
export const LASSO_PATH_KEYS = {
  Backspace: "removeLastAnchor",
  Delete: "removeLastAnchor",
  Enter: "close",
  Escape: "cancel",
  NumpadEnter: "close",
} as const;

type LassoPathKey = keyof typeof LASSO_PATH_KEYS;

/**
 * A Polygonal or Magnetic path (or a freehand one continued with Alt) that
 * lives across presses. `pending` is the segment from the last anchor to
 * the pointer: straight, or a live wire along edges for Magnetic.
 */
export class LassoPathState extends StateNode {
  static override id = "path";

  private closesOnAltRelease = false;
  private cursor: SelectionPointerUpdate | null = null;
  private edges: EdgeMap | null = null;
  private lastPress: { at: number; point: RasterPoint } | null = null;
  private path: LassoPath = startLassoPath({ x: 0, y: 0 });
  private pending: RasterPoint[] = [];
  private press: { drewFreehand: boolean } | null = null;

  override onEnter(entry: LassoPathEntry) {
    const { gesture, kind } = this.parent as LassoOwner;

    this.edges =
      kind === "magnetic"
        ? createPlaneEdgeMap(this.editor, gesture.plane)
        : null;
    this.closesOnAltRelease = Boolean(entry.closesOnAltRelease);
    this.cursor = null;
    this.pending = [];
    this.path = entry.path ?? startLassoPath(this.snap(gesture.start));
    this.press = entry.press ? { drewFreehand: false } : null;
    this.lastPress = entry.press
      ? { at: performance.now(), point: entry.press }
      : null;
    // Space pans between presses, as in Photoshop.
    this.editor.getState().setPixelSelectionGestureActive(false);
    this.showPreview();
  }

  onPointerDown({ event, point }: SelectionPointerDown & { event?: any }) {
    const update = {
      altKey: event?.altKey,
      point,
      preserveAspectRatio: event?.shiftKey,
    };

    if (this.isDoubleClick(point, event?.detail) || this.isNearStart(point)) {
      this.close(Boolean(event?.altKey));
      return;
    }

    this.lastPress = { at: performance.now(), point };
    this.press = { drewFreehand: false };
    this.path = extendLassoPath(this.path, this.getSegment(update));
    this.cursor = update;
    this.pending = [];
    this.showPreview();
  }

  onPointerMove(info: SelectionPointerUpdate) {
    if (
      this.press &&
      isSelectionDrag(info) &&
      (this.closesOnAltRelease || info.altKey)
    ) {
      this.press.drewFreehand = true;
      this.path = extendLassoPath(this.path, [this.toPlane(info.point)], {
        anchor: false,
      });
      this.pending = [];
      this.showPreview();
      return;
    }

    if (!this.press && this.closesOnAltRelease && !info.altKey) {
      this.close(true);
      return;
    }

    this.track(info);
  }

  onPointerUp(info: SelectionPointerUpdate) {
    if (this.press?.drewFreehand) {
      this.path = extendLassoPath(this.path, []);
    }

    this.press = null;

    if (this.closesOnAltRelease && !info.altKey) {
      this.close(true);
      return;
    }

    this.track(info);
  }

  onKeyDown({ code }: { code: LassoPathKey }) {
    const action = LASSO_PATH_KEYS[code];

    if (action === "close") {
      this.close(false);
    } else if (action === "cancel") {
      this.onCancel();
    } else if (action === "removeLastAnchor") {
      this.removeLastAnchor();
    }
  }

  onCancel() {
    this.editor.pixelSelection.setPreview(null);
    this.parent?.transition("idle");
  }

  private removeLastAnchor() {
    const path = removeLastLassoAnchor(this.path);

    if (!path) {
      this.onCancel();
      return;
    }

    this.path = path;
    this.pending = [];

    if (this.cursor) {
      this.track(this.cursor);
    } else {
      this.showPreview();
    }
  }

  /** Closes to the start; Magnetic runs a live wire unless `straight`. */
  private close(straight: boolean) {
    const { gesture } = this.parent as LassoOwner;
    const closing =
      this.edges && !straight
        ? traceLiveWire(
            this.edges,
            getLassoEnd(this.path),
            getLassoStart(this.path),
            this.editor.selectionToolSettings.magnetic
          )
        : [];

    finishLasso(this.editor, gesture, [...this.path.points, ...closing]);
    this.parent?.transition("idle");
  }

  /** Follows the pointer; Magnetic fastens points as the wire grows. */
  private track(info: SelectionPointerUpdate) {
    this.cursor = info;

    let segment = this.getSegment(info);
    const spacing = this.getFastenSpacing(info);

    if (spacing) {
      for (let guard = 0; segment.length > spacing && guard < 64;) {
        this.path = extendLassoPath(this.path, segment.slice(0, spacing));
        segment = this.getSegment(info);
        guard += 1;
      }
    }

    this.pending = segment;
    this.showPreview();
  }

  private getSegment(info: SelectionPointerUpdate): RasterPoint[] {
    const end = getLassoEnd(this.path);
    const point = this.toPlane(info.point);

    if (this.edges && !info.altKey) {
      return traceLiveWire(
        this.edges,
        end,
        this.snap(point),
        this.editor.selectionToolSettings.magnetic
      );
    }

    return [info.preserveAspectRatio ? constrainTo45(end, point) : point];
  }

  private getFastenSpacing(info: SelectionPointerUpdate) {
    if (!this.edges || info.altKey) {
      return 0;
    }

    const { frequency } = this.editor.selectionToolSettings.magnetic;

    return Math.round(8 + (100 - frequency) * 0.9);
  }

  /** Magnetic points land on the strongest nearby edge. */
  private snap(point: RasterPoint) {
    return this.edges
      ? snapToEdge(
          this.edges,
          point,
          this.editor.selectionToolSettings.magnetic
        )
      : point;
  }

  private isNearStart(point: RasterPoint) {
    const { gesture } = this.parent as LassoOwner;
    const start = planeToWorldPoint(
      this.editor,
      gesture.plane,
      getLassoStart(this.path)
    );

    return Boolean(
      start &&
      this.path.anchors.length >= 2 &&
      Math.hypot(point.x - start.x, point.y - start.y) * this.editor.zoom <=
        CLOSE_RADIUS_PX
    );
  }

  private isDoubleClick(point: RasterPoint, detail?: number) {
    const last = this.lastPress;

    return (
      (detail ?? 0) >= 2 ||
      Boolean(
        last &&
        performance.now() - last.at <= DOUBLE_CLICK_MS &&
        Math.hypot(point.x - last.point.x, point.y - last.point.y) *
          this.editor.zoom <=
          DOUBLE_CLICK_RADIUS_PX
      )
    );
  }

  private toPlane(point: RasterPoint) {
    const { gesture } = this.parent as LassoOwner;

    return toGesturePlanePoint(this.editor, gesture, point);
  }

  private showPreview() {
    const { gesture } = this.parent as LassoOwner;

    showLassoPreview(
      this.editor,
      gesture,
      toOpenSvgPath([...this.path.points, ...this.pending])
    );
  }
}
