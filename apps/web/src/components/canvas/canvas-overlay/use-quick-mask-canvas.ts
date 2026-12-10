import { type RefObject, useLayoutEffect, useRef } from "react";
import { useEditor } from "../../../editor-react/use-editor";

interface Rect {
  height: number;
  width: number;
  x: number;
  y: number;
}

interface CoverageMask {
  readonly data: Uint8ClampedArray;
  readonly rect: Readonly<Rect>;
}

interface QuickMaskView {
  height: number;
  mask: CoverageMask | null;
  planeId: string;
  stroke: {
    buffer: { mask: CoverageMask };
    result?: CoverageMask | null;
  } | null;
  width: number;
}

interface Drawn {
  height: number;
  mask: CoverageMask | null;
  planeId: string;
  tint: [number, number, number];
  width: number;
}

/**
 * Keeps a plane-sized canvas showing the Quick Mask tint (opaque where
 * unselected). Redraws only the stroke's dirty px or the area two masks
 * can differ in, never the whole plane after the first draw.
 */
export const useQuickMaskCanvas = (
  canvasRef: RefObject<HTMLCanvasElement | null>,
  view: QuickMaskView | null
) => {
  const editor = useEditor();
  const drawn = useRef<Drawn | null>(null);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");

    if (!(view && canvas && context)) {
      drawn.current = null;
      return;
    }

    const previous = drawn.current;
    const dirty = editor.pixelSelection.quickMask.takeDirty();

    if (
      !previous ||
      previous.planeId !== view.planeId ||
      previous.width !== view.width ||
      previous.height !== view.height
    ) {
      canvas.width = view.width;
      canvas.height = view.height;
      const tint = readTint(canvas);

      drawRegion(context, view.mask, tint, {
        height: view.height,
        width: view.width,
        x: 0,
        y: 0,
      });
      drawn.current = { ...view, tint };
      return;
    }

    const { tint } = previous;
    // A stroke's buffer starts as, and commits to, what is already drawn.
    const buffer = view.stroke?.buffer.mask;
    const continuesStroke =
      Boolean(buffer) &&
      (view.mask === buffer ||
        (view.mask === view.stroke?.result && previous.mask === buffer));

    if (view.mask !== previous.mask && !continuesStroke) {
      const region = unionRects(previous.mask?.rect, view.mask?.rect);

      if (region) {
        drawRegion(context, view.mask, tint, region);
      }
    } else if (dirty) {
      drawRegion(context, view.mask, tint, dirty);
    }

    drawn.current = { ...previous, mask: view.mask };
  });
};

const drawRegion = (
  context: CanvasRenderingContext2D,
  mask: CoverageMask | null,
  [red, green, blue]: [number, number, number],
  region: Rect
) => {
  const image = context.createImageData(region.width, region.height);
  const { data } = image;

  for (let row = 0; row < region.height; row += 1) {
    const y = region.y + row - (mask?.rect.y ?? 0);
    const inRows = mask && y >= 0 && y < mask.rect.height;

    for (let column = 0; column < region.width; column += 1) {
      const x = region.x + column - (mask?.rect.x ?? 0);
      const offset = (row * region.width + column) * 4;
      const coverage =
        inRows && x >= 0 && x < mask.rect.width
          ? mask.data[y * mask.rect.width + x]
          : 0;

      data[offset] = red;
      data[offset + 1] = green;
      data[offset + 2] = blue;
      data[offset + 3] = 255 - coverage;
    }
  }

  context.putImageData(image, region.x, region.y);
};

// Resolves the tint token to RGB through the canvas's own color parser.
const readTint = (canvas: HTMLCanvasElement): [number, number, number] => {
  const probe = document.createElement("canvas").getContext("2d");
  const color = getComputedStyle(canvas)
    .getPropertyValue("--canvas-quick-mask-tint")
    .trim();

  if (!(probe && color)) {
    return [255, 0, 0];
  }

  probe.fillStyle = color;
  probe.fillRect(0, 0, 1, 1);
  const [red, green, blue] = probe.getImageData(0, 0, 1, 1).data;

  return [red, green, blue];
};

const unionRects = (
  first: Readonly<Rect> | undefined,
  second: Readonly<Rect> | undefined
): Rect | null => {
  if (!(first && second)) {
    const only = first || second;

    return only ? { ...only } : null;
  }

  const x = Math.min(first.x, second.x);
  const y = Math.min(first.y, second.y);

  return {
    height: Math.max(first.y + first.height, second.y + second.height) - y,
    width: Math.max(first.x + first.width, second.x + second.width) - x,
    x,
    y,
  };
};
