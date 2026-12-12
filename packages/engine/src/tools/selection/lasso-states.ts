import type { Editor } from "../../editor";
import type { RasterPoint } from "../../raster/contracts";
import { StateNode } from "../state-node";
import {
  extendLassoPath,
  type LassoPath,
  startLassoPath,
  toOpenSvgPath,
} from "./lasso-path";
import {
  isSelectionDrag,
  type SelectionGesture,
  type SelectionGestureOwner,
  type SelectionPointerUpdate,
  toGesturePlanePoint,
} from "./selection-gesture";
import type { LassoKind } from "./selection-tool-settings";

export type LassoOwner = SelectionGestureOwner & { kind: LassoKind };

export type LassoPathEntry = {
  closesOnAltRelease?: boolean;
  path?: LassoPath;
  press?: RasterPoint;
};

export class LassoIdleState extends StateNode {
  static override id = "idle";

  override onEnter() {
    this.editor.getState().setPixelSelectionGestureActive(false);
  }
}

export class LassoPointingState extends StateNode {
  static override id = "pointing";

  override onEnter() {
    this.editor.getState().setPixelSelectionGestureActive(true);
  }

  onPointerMove(info: SelectionPointerUpdate) {
    if (!isSelectionDrag(info)) {
      return;
    }

    const { gesture } = this.parent as LassoOwner;

    this.parent?.transition(
      gesture.startsInsideSelection ? "moving_selection" : "freehand",
      info
    );
  }

  onPointerUp(info: SelectionPointerUpdate) {
    if (isSelectionDrag(info)) {
      this.onPointerMove(info);
      this.parent?.current?.handleEvent("onPointerUp", info);
      return;
    }

    const { gesture, kind } = this.parent as LassoOwner;

    if (kind !== "freehand") {
      this.parent?.transition("path", {});
      return;
    }

    if (gesture.mode === "replace") {
      this.editor.pixelSelection.deselect();
    }

    this.parent?.transition("idle");
  }

  onCancel() {
    this.parent?.transition("idle");
  }
}

export class LassoFreehandState extends StateNode {
  static override id = "freehand";

  private altReleased = false;
  private points: RasterPoint[] = [];

  override onEnter(info: SelectionPointerUpdate) {
    const { gesture } = this.parent as LassoOwner;

    this.altReleased = false;
    this.points = [gesture.start];
    this.onPointerMove(info);
  }

  onPointerMove(info: SelectionPointerUpdate) {
    const { gesture } = this.parent as LassoOwner;
    const point = toGesturePlanePoint(this.editor, gesture, info.point);
    const last = this.points.at(-1) as RasterPoint;

    this.altReleased ||= !info.altKey;

    if (Math.hypot(point.x - last.x, point.y - last.y) >= 0.5) {
      this.points.push(point);
    }

    showLassoPreview(this.editor, gesture, toOpenSvgPath(this.points));
  }

  onPointerUp(info: SelectionPointerUpdate) {
    this.onPointerMove(info);

    const { gesture } = this.parent as LassoOwner;
    const altCounts =
      Boolean(info.altKey) && (!gesture.altAtStart || this.altReleased);

    if (altCounts) {
      const entry: LassoPathEntry = {
        closesOnAltRelease: true,
        path: extendLassoPath(
          startLassoPath(this.points[0]),
          this.points.slice(1)
        ),
      };

      this.parent?.transition("path", entry);
      return;
    }

    finishLasso(this.editor, gesture, this.points);
    this.parent?.transition("idle");
  }

  onCancel() {
    this.editor.pixelSelection.setPreview(null);
    this.parent?.transition("idle");
  }
}

export const showLassoPreview = (
  editor: Editor,
  gesture: SelectionGesture,
  path: string
) => {
  editor.pixelSelection.setPreview({
    kind: "outline",
    path,
    planeId: gesture.plane.id,
  });
};

export const finishLasso = (
  editor: Editor,
  gesture: SelectionGesture,
  points: readonly RasterPoint[]
) => {
  const { antiAlias, feather } = editor.selectionToolSettings;

  editor.pixelSelection.setPreview(null);

  if (points.length >= 3) {
    editor.pixelSelection.selectPolygon(points, {
      antiAlias,
      feather,
      mode: gesture.mode,
      planeId: gesture.plane.id,
    });
  }
};
