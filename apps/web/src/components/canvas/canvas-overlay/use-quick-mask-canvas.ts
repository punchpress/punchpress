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
 * can differ in; outside the mask's ROI a redraw is a single fill.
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

// Rows per ImageData band: bounds the CPU copy to one band, not the plane.
const BAND_ROWS = 256;

// One tint fill for the region, then per-pixel alpha only where the mask's
// ROI overlaps it.
const drawRegion = (
  context: CanvasRenderingContext2D,
  mask: CoverageMask | null,
  [red, green, blue]: [number, number, number],
  region: Rect
) => {
  context.fillStyle = `rgb(${red} ${green} ${blue})`;
  context.clearRect(region.x, region.y, region.width, region.height);
  context.fillRect(region.x, region.y, region.width, region.height);

  const covered = mask ? intersect(region, mask.rect) : null;

  if (!(mask && covered)) {
    return;
  }

  const image = context.createImageData(
    covered.width,
    Math.min(BAND_ROWS, covered.height)
  );
  // Tint RGBA words (little-endian byte order); alpha is filled per px.
  const words = new Uint32Array(image.data.buffer);
  const rgb = red + green * 0x1_00 + blue * 0x1_00_00;

  for (let top = 0; top < covered.height; top += BAND_ROWS) {
    const rows = Math.min(BAND_ROWS, covered.height - top);

    for (let row = 0; row < rows; row += 1) {
      const from =
        (covered.y + top + row - mask.rect.y) * mask.rect.width +
        covered.x -
        mask.rect.x;

      for (let column = 0; column < covered.width; column += 1) {
        words[row * covered.width + column] =
          (255 - mask.data[from + column]) * 0x1_00_00_00 + rgb;
      }
    }

    context.putImageData(
      image,
      covered.x,
      covered.y + top,
      0,
      0,
      covered.width,
      rows
    );
  }
};

const intersect = (a: Readonly<Rect>, b: Readonly<Rect>): Rect | null => {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);

  return right > x && bottom > y
    ? { height: bottom - y, width: right - x, x, y }
    : null;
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
