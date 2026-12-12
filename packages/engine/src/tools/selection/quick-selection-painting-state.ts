import type { RasterPlanePixels, RasterPoint } from "../../raster/contracts";
import {
  contoursToSvgPath,
  traceMaskContours,
} from "../../raster/pixel-selection/contour";
import { samplePlane } from "../../raster/pixel-selection/sample-plane";
import {
  captureSamplingBasis,
  quickSelectMask,
} from "../../raster/pixel-selection/sampling-commands";
import { StateNode } from "../state-node";
import {
  type SelectionGestureOwner,
  type SelectionPointerUpdate,
  toGesturePlanePoint,
} from "./selection-gesture";

// Live growth recomputes at most this often during a drag.
const PREVIEW_INTERVAL_MS = 50;

/**
 * One Quick Selection stroke: the plane is sampled once at pointer-down,
 * the grown region previews as the brush moves, and pointer-up commits it
 * as one history step. The first stroke in replace mode switches the tool
 * to add, as Photoshop does.
 */
export class QuickSelectionPaintingState extends StateNode {
  static override id = "painting";

  private isCurrent: () => boolean = () => false;
  private pixels: Promise<RasterPlanePixels | null> = Promise.resolve(null);
  private points: RasterPoint[] = [];
  private previewTimer: ReturnType<typeof setTimeout> | null = null;
  private stroke = 0;

  override onEnter() {
    const { gesture } = this.parent as SelectionGestureOwner;

    this.editor.getState().setPixelSelectionGestureActive(true);
    this.stroke += 1;
    this.points = [gesture.start];
    this.isCurrent = captureSamplingBasis(this.editor, gesture.plane.id);
    this.pixels = samplePlane(this.editor, gesture.plane, {
      sampleAllLayers: this.editor.selectionToolSettings.sampleAllLayers,
    });
    this.schedulePreview();
  }

  override onExit() {
    if (this.previewTimer) {
      clearTimeout(this.previewTimer);
      this.previewTimer = null;
    }

    // Lets the sampled plane and its Lab tiles go once the stroke commits.
    this.pixels = Promise.resolve(null);
    this.editor.pixelSelection.setPreview(null);
    this.editor.getState().setPixelSelectionGestureActive(false);
  }

  onPointerMove(info: SelectionPointerUpdate) {
    const { gesture } = this.parent as SelectionGestureOwner;

    this.points.push(toGesturePlanePoint(this.editor, gesture, info.point));
    this.schedulePreview();
  }

  onPointerUp(info: SelectionPointerUpdate) {
    this.onPointerMove(info);

    const { gesture } = this.parent as SelectionGestureOwner;
    const { isCurrent, pixels, points } = this;

    this.parent?.transition("idle");
    void pixels.then((sampled) => {
      if (!(sampled && isCurrent())) {
        return;
      }

      const committed = this.editor.pixelSelection.set(
        this.buildMask(sampled, points),
        {
          historyName: "quick selection",
          mode: gesture.mode,
          planeId: gesture.plane.id,
        }
      );

      if (committed && gesture.mode === "replace") {
        this.editor.setSelectionToolSettings({ quickSelectionMode: "add" });
      }
    });
  }

  onCancel() {
    this.parent?.transition("idle");
  }

  private buildMask(pixels: RasterPlanePixels, points: readonly RasterPoint[]) {
    const settings = this.editor.selectionToolSettings;

    return quickSelectMask(pixels, points, {
      antiAlias: settings.antiAlias,
      size: settings.quickSelectionSize,
    });
  }

  private schedulePreview() {
    if (this.previewTimer) {
      return;
    }

    const stroke = this.stroke;

    this.previewTimer = setTimeout(async () => {
      const pixels = await this.pixels;

      this.previewTimer = null;

      if (!pixels || stroke !== this.stroke || this.parent?.current !== this) {
        return;
      }

      const { gesture } = this.parent as SelectionGestureOwner;
      const mask = this.buildMask(pixels, this.points);

      this.editor.pixelSelection.setPreview(
        mask
          ? {
              kind: "outline",
              path: contoursToSvgPath(traceMaskContours(mask)),
              planeId: gesture.plane.id,
            }
          : null
      );
    }, PREVIEW_INTERVAL_MS);
  }
}
