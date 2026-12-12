import type { RasterPoint, RasterRect } from "../../raster/contracts";
import { contoursToSvgPath } from "../../raster/pixel-selection/contour";
import { getEllipsePoints } from "../../raster/pixel-selection/rasterize";
import { StateNode } from "../state-node";
import {
  isSelectionDrag,
  type SelectionGestureOwner,
  type SelectionPointerUpdate,
  toGesturePlanePoint,
} from "./selection-gesture";

export class MarqueeIdleState extends StateNode {
  static override id = "idle";

  override onEnter() {
    this.editor.getState().setPixelSelectionGestureActive(false);
  }
}

export class MarqueePointingState extends StateNode {
  static override id = "pointing";

  override onEnter() {
    this.editor.getState().setPixelSelectionGestureActive(true);
  }

  onPointerMove(info: SelectionPointerUpdate) {
    if (!isSelectionDrag(info)) {
      return;
    }

    const { gesture } = this.parent as SelectionGestureOwner;

    this.parent?.transition(
      gesture.startsInsideSelection ? "moving_selection" : "dragging",
      info
    );
  }

  onPointerUp(info: SelectionPointerUpdate) {
    if (isSelectionDrag(info)) {
      this.onPointerMove(info);
      this.parent?.current?.handleEvent("onPointerUp", info);
      return;
    }

    if ((this.parent as SelectionGestureOwner).gesture.mode === "replace") {
      this.editor.pixelSelection.deselect();
    }

    this.parent?.transition("idle");
  }

  onCancel() {
    this.parent?.transition("idle");
  }
}

export class MarqueeDraggingState extends StateNode {
  static override id = "dragging";

  private anchor: RasterPoint = { x: 0, y: 0 };
  private altReleased = false;
  private lastPoint: RasterPoint = { x: 0, y: 0 };
  private rect: RasterRect | null = null;
  private shiftReleased = false;

  override onEnter(info: SelectionPointerUpdate) {
    const { gesture } = this.parent as SelectionGestureOwner;

    this.anchor = gesture.start;
    this.lastPoint = gesture.start;
    this.altReleased = false;
    this.shiftReleased = false;
    this.onPointerMove(info);
  }

  onPointerMove(info: SelectionPointerUpdate) {
    const { gesture } = this.parent as SelectionGestureOwner;
    const point = toGesturePlanePoint(this.editor, gesture, info.point);

    // Space repositions: the whole marquee follows the pointer.
    if (info.spaceKey) {
      this.anchor = {
        x: this.anchor.x + point.x - this.lastPoint.x,
        y: this.anchor.y + point.y - this.lastPoint.y,
      };
    }

    // A modifier that picked the mode at pointer-down only constrains or
    // centers after it is released and pressed again (Photoshop).
    this.shiftReleased ||= !info.preserveAspectRatio;
    this.altReleased ||= !info.altKey;
    this.lastPoint = point;
    this.rect = getMarqueeRect(this.anchor, point, {
      constrain:
        Boolean(info.preserveAspectRatio) &&
        (!gesture.shiftAtStart || this.shiftReleased),
      fromCenter:
        Boolean(info.altKey) && (!gesture.altAtStart || this.altReleased),
    });
    this.editor.pixelSelection.setPreview({
      kind: "outline",
      path: contoursToSvgPath([this.getOutline(this.rect)]),
      planeId: gesture.plane.id,
    });
  }

  onPointerUp(info: SelectionPointerUpdate) {
    this.onPointerMove(info);

    const { gesture } = this.parent as SelectionGestureOwner;
    const settings = this.editor.selectionToolSettings;
    const options = {
      antiAlias: settings.antiAlias,
      feather: settings.feather,
      mode: gesture.mode,
      planeId: gesture.plane.id,
    };

    this.editor.pixelSelection.setPreview(null);

    if (this.rect && this.rect.width > 0 && this.rect.height > 0) {
      if (settings.marqueeShape === "ellipse") {
        this.editor.pixelSelection.selectEllipse(this.rect, options);
      } else {
        this.editor.pixelSelection.selectRect(this.rect, options);
      }
    }

    this.parent?.transition("idle");
  }

  onCancel() {
    this.editor.pixelSelection.setPreview(null);
    this.parent?.transition("idle");
  }

  private getOutline(rect: RasterRect): RasterPoint[] {
    if (this.editor.selectionToolSettings.marqueeShape === "ellipse") {
      return getEllipsePoints(rect);
    }

    return [
      { x: rect.x, y: rect.y },
      { x: rect.x + rect.width, y: rect.y },
      { x: rect.x + rect.width, y: rect.y + rect.height },
      { x: rect.x, y: rect.y + rect.height },
    ];
  }
}

/** Whole-pixel marquee bounds from a drag anchor to the pointer. */
const getMarqueeRect = (
  anchor: RasterPoint,
  point: RasterPoint,
  { constrain, fromCenter }: { constrain: boolean; fromCenter: boolean }
): RasterRect => {
  let dx = point.x - anchor.x;
  let dy = point.y - anchor.y;

  if (constrain) {
    const size = Math.max(Math.abs(dx), Math.abs(dy));

    dx = Math.sign(dx || 1) * size;
    dy = Math.sign(dy || 1) * size;
  }

  const [x0, x1] = fromCenter
    ? [anchor.x - Math.abs(dx), anchor.x + Math.abs(dx)]
    : [Math.min(anchor.x, anchor.x + dx), Math.max(anchor.x, anchor.x + dx)];
  const [y0, y1] = fromCenter
    ? [anchor.y - Math.abs(dy), anchor.y + Math.abs(dy)]
    : [Math.min(anchor.y, anchor.y + dy), Math.max(anchor.y, anchor.y + dy)];
  const x = Math.round(x0);
  const y = Math.round(y0);

  return { height: Math.round(y1) - y, width: Math.round(x1) - x, x, y };
};
