import type { Editor } from "../../editor";
import {
  createQuickMaskBuffer,
  createRasterDabGenerator,
  finishQuickMaskBuffer,
  getQuickMaskPaintValue,
  paintQuickMaskDabs,
  type RasterDab,
  type RasterOperation,
  type RasterPoint,
  type RasterStrokeSettings,
  worldToPlanePoint,
} from "../../raster";

type QuickMaskStrokeInput = {
  operation: RasterOperation;
  point: RasterPoint;
  settings: RasterStrokeSettings;
};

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
      editor.selection.preview.notifyInteractionChanged();
    }
  };
  let active = true;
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
