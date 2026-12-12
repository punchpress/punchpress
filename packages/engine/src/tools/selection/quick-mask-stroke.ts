import type { Editor } from "../../editor";
import type {
  RasterDab,
  RasterOperation,
  RasterPoint,
  RasterStrokeSettings,
} from "../../raster/contracts";
import { createRasterDabGenerator } from "../../raster/dab-generator";
import { worldToPlanePoint } from "../../raster/pixel-selection/plane";
import {
  createQuickMaskBuffer,
  finishQuickMaskBuffer,
  getQuickMaskPaintValue,
  paintQuickMaskDabs,
} from "../../raster/pixel-selection/quick-mask-paint";

type QuickMaskStrokeInput = {
  operation: RasterOperation;
  point: RasterPoint;
  settings: RasterStrokeSettings;
};

/**
 * Brush or Eraser in Quick Mask: dabs paint the selection's coverage on its
 * plane instead of any Raster. The Eraser paints white (selected). One
 * stroke is one undo step.
 */
export const beginQuickMaskStroke = (
  editor: Editor,
  { operation, point, settings }: QuickMaskStrokeInput
) => {
  const selection = editor.pixelSelection;
  const plane = selection.getGesturePlane(point);
  const start = plane ? worldToPlanePoint(editor, plane, point) : null;

  if (!(plane && start)) {
    return null;
  }

  const current = selection.current;
  const base =
    current?.planeId === plane.id &&
    current.mask.planeWidth === plane.width &&
    current.mask.planeHeight === plane.height
      ? current.mask
      : null;
  const stroke = {
    buffer: createQuickMaskBuffer(plane.width, plane.height, base),
    planeId: plane.id,
  };
  const value =
    operation === "erase" ? 255 : getQuickMaskPaintValue(settings.color);
  const generator = createRasterDabGenerator(settings);
  const toPlane = (next: RasterPoint) =>
    worldToPlanePoint(editor, plane, next) ?? start;
  const paint = (dabs: readonly RasterDab[]) => {
    if (dabs.length > 0) {
      paintQuickMaskDabs(stroke.buffer, dabs, value);
      editor.notifyInteractionPreviewChanged();
    }
  };
  let active = true;
  // Pressing Q mid-stroke leaves Quick Mask; the stroke then ends unapplied.
  const live = () => active && selection.quickMask.isPainting(stroke);

  selection.quickMask.setStroke(stroke);
  paint(generator.append([start]));

  return {
    cancel: () => {
      if (live()) {
        selection.quickMask.setStroke(null);
      }
      active = false;
    },
    cancelOnEscape: true,
    complete: (input: { point: RasterPoint }) => {
      if (!live()) {
        active = false;
        return;
      }

      active = false;
      paint(generator.append([toPlane(input.point)]));
      paint(generator.finish());

      const result = finishQuickMaskBuffer(stroke.buffer);

      selection.quickMask.setStroke({ ...stroke, result });
      selection.set(result, {
        historyName:
          operation === "erase" ? "quick mask eraser" : "quick mask brush",
        planeId: plane.id,
      });
    },
    preservePointerSamples: true,
    settle: () => {
      if (live()) {
        paint(generator.catchUp());
      }
    },
    update: (input: { point: RasterPoint }) => {
      if (live()) {
        paint(generator.append([toPlane(input.point)]));
      }
    },
    updateBatch: (inputs: readonly { point: RasterPoint }[]) => {
      if (live()) {
        paint(generator.append(inputs.map((input) => toPlane(input.point))));
      }
    },
  };
};
