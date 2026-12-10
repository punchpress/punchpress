import { worldToPlanePoint } from "../../pixel-selection/plane";
import {
  createQuickMaskBuffer,
  finishQuickMaskBuffer,
  getQuickMaskPaintValue,
  paintQuickMaskDabs,
} from "../../pixel-selection/quick-mask-paint";
import type {
  RasterDab,
  RasterOperation,
  RasterPoint,
  RasterStrokeSettings,
} from "../../raster/contracts";
import { createRasterDabGenerator } from "../../raster/dab-generator";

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
  editor,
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

  selection.quickMask.setStroke(stroke);
  paint(generator.append([start]));

  return {
    cancel: () => {
      if (active) {
        active = false;
        selection.quickMask.setStroke(null);
      }
    },
    complete: (input: { point: RasterPoint }) => {
      if (!active) {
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
      if (active) {
        paint(generator.catchUp());
      }
    },
    update: (input: { point: RasterPoint }) => {
      if (active) {
        paint(generator.append([toPlane(input.point)]));
      }
    },
    updateBatch: (inputs: readonly { point: RasterPoint }[]) => {
      if (active) {
        paint(generator.append(inputs.map((input) => toPlane(input.point))));
      }
    },
  };
};
