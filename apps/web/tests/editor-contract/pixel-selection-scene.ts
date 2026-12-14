import {
  createDefaultArtboardNode,
  createDefaultImageNode,
  Editor,
  type PixelSelectionHost,
  type RasterPlaneMask,
  type RasterPlanePixels,
} from "@punchpress/engine";

export const FRAME_ORIGIN = { x: 100, y: 50 };

/**
 * A resident Canvas2D stand-in: records masked operations and round-trips
 * PNGs as JSON pixel payloads so channels survive serialize and package.
 */
export const createFakePixelRuntime = () => {
  const log = {
    masks: [] as { operation: unknown; rect: unknown; targetId: string }[],
    redo: 0,
    undo: 0,
    encoded: [] as RasterPlanePixels[],
  };
  const runtime = {
    applyPlaneMask: ({ mask, operation, targetId }) => {
      log.masks.push({ operation, rect: { ...mask.rect }, targetId });
      return {
        redo: () => {
          log.redo += 1;
        },
        undo: () => {
          log.undo += 1;
        },
      };
    },
    decodePng: async (src: Blob | string) =>
      JSON.parse(
        typeof src === "string"
          ? atob(src.slice(src.indexOf(",") + 1))
          : await src.text(),
        (key, value) => (key === "data" ? new Uint8ClampedArray(value) : value)
      ) as RasterPlanePixels,
    encodeMaskPng: async (mask: RasterPlaneMask) =>
      toPngBlob(maskToPixels(mask)),
    encodePng: (pixels: RasterPlanePixels) => {
      log.encoded.push(pixels);
      return Promise.resolve(toPngBlob(pixels));
    },
    extractPlanePixels: async ({ mask }) => ({
      rect: { ...mask.rect },
      src: "data:image/png;base64,cGl4ZWxz",
    }),
    readPlanePixels: ({ rect }) => ({
      data: new Uint8ClampedArray(rect.width * rect.height * 4).fill(255),
      height: rect.height,
      width: rect.width,
    }),
    resolveSurface: () => ({ beginStroke: () => null }),
  };

  return { log, runtime };
};

/** Frame 200×100 at world (100, 50) holding Raster `raster` at `rasterBox`. */
export const createPixelScene = ({
  pixelSelectionHost = null,
  rasterBox = { height: 100, width: 200, x: 0, y: 0 },
}: {
  pixelSelectionHost?: PixelSelectionHost | null;
  rasterBox?: { height: number; width: number; x: number; y: number };
} = {}) => {
  const { log, runtime } = createFakePixelRuntime();
  const editor = new Editor({ pixelSelectionHost, rasterSurface: runtime });
  const frame = {
    ...createDefaultArtboardNode(),
    height: 100,
    id: "frame",
    transform: { rotation: 0, scaleX: 1, scaleY: 1, ...FRAME_ORIGIN },
    width: 200,
  };
  const raster = {
    ...createDefaultImageNode({
      height: rasterBox.height,
      src: "data:image/png;base64,ZXhpc3Rpbmc=",
      width: rasterBox.width,
    }),
    id: "raster",
    name: "Paint",
    parentId: frame.id,
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: FRAME_ORIGIN.x + rasterBox.x,
      y: FRAME_ORIGIN.y + rasterBox.y,
    },
  };

  editor.getState().loadNodes([frame, raster]);
  editor.selection.select(raster.id);
  return { editor, log };
};

/** Lets async pixel commands started by a key press settle. */
export const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** The window keydown path minus the DOM target check. */
export const pressKey = (
  editor: Editor,
  key: string,
  modifiers: Partial<
    Record<"altKey" | "ctrlKey" | "metaKey" | "shiftKey", boolean>
  > = {},
  code = key
) => {
  const event = {
    altKey: false,
    code,
    ctrlKey: false,
    key,
    metaKey: false,
    preventDefault: () => undefined,
    shiftKey: false,
    target: null,
    ...modifiers,
  };
  const lowered = key.toLowerCase();

  return (
    editor.tools.handleEditingShortcutKeyDown(event, lowered) ||
    editor.tools.handleCanvasShortcutKeyDown(event, lowered)
  );
};

const maskToPixels = (mask: RasterPlaneMask): RasterPlanePixels => {
  const data = new Uint8ClampedArray(mask.planeWidth * mask.planeHeight * 4);

  for (let y = 0; y < mask.rect.height; y += 1) {
    for (let x = 0; x < mask.rect.width; x += 1) {
      const offset =
        ((mask.rect.y + y) * mask.planeWidth + mask.rect.x + x) * 4;

      data[offset] = mask.data[y * mask.rect.width + x];
      data[offset + 3] = 255;
    }
  }

  return { data, height: mask.planeHeight, width: mask.planeWidth };
};

const toPngBlob = (pixels: RasterPlanePixels) =>
  new Blob(
    [
      JSON.stringify({
        data: Array.from(pixels.data),
        height: pixels.height,
        width: pixels.width,
      }),
    ],
    { type: "image/png" }
  );
