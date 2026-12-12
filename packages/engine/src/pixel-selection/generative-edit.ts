import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import type { RasterPlanePixels, RasterRect } from "../raster/contracts";
import type { SelectionMask } from "./mask";
import { isOnPlane } from "./pixel-target";
import { preparePlaneLayer } from "./plane-layer";
import {
  blobToDataUrl,
  createPlaneImageNode,
  getPlaneInsertion,
  insertLayerAbove,
} from "./plane-raster-layer";

export type ExportedSelectionMask = {
  planeHeight: number;
  planeId: string;
  planeWidth: number;
  /** Plane-sized PNG, white = selected. */
  png: Blob;
  rect: RasterRect;
};

export type ApplyEditOptions = {
  name: string;
  /** Where a rect-sized result sits in the plane; defaults to the selection bounds. */
  rect?: RasterRect;
  /** Drop the result when the selection changed since this revision. */
  revision?: number;
};

export type SelectionEditResult =
  | "applied"
  | "cancelled"
  | "failed"
  | "stale"
  | "unavailable";

export const exportMask = async (
  editor: Editor
): Promise<ExportedSelectionMask | null> => {
  const plane = editor.pixelSelection.getPlane();
  const mask = editor.pixelSelection.getMask();
  const png = mask ? await editor.rasterSurface?.encodeMaskPng?.(mask) : null;

  return plane && mask && png
    ? {
        planeHeight: plane.height,
        planeId: plane.id,
        planeWidth: plane.width,
        png,
        rect: { ...mask.rect },
      }
    : null;
};

/** The plane's visible Rasters composited at plane size, as a PNG. */
export const exportPlaneImage = async (
  editor: Editor
): Promise<Blob | null> => {
  const plane = editor.pixelSelection.getPlane();
  const runtime = editor.rasterSurface;

  if (!(plane && runtime?.readPlanePixels && runtime.encodePng)) {
    return null;
  }

  const layers = (
    await Promise.all(
      getPlaneRasters(editor, plane.id).map((node: NodeDocument) =>
        preparePlaneLayer(editor, plane, node.id)
      )
    )
  ).filter((layer): layer is NonNullable<typeof layer> => Boolean(layer));
  const pixels = runtime.readPlanePixels({
    layers,
    plane: { height: plane.height, width: plane.width },
    rect: { height: plane.height, width: plane.width, x: 0, y: 0 },
  });

  return pixels ? runtime.encodePng(pixels) : null;
};

/**
 * Inserts an edit result as a new Raster above the active layer, masked by
 * the selection's coverage, as one history step.
 */
export const applyEdit = async (
  editor: Editor,
  png: Blob,
  { name, rect, revision }: ApplyEditOptions
) => {
  const runtime = editor.rasterSurface;
  const plane = editor.pixelSelection.getPlane();
  const mask = editor.pixelSelection.getMask();
  const pixels = mask ? await runtime?.decodePng?.(png) : null;
  const origin = pixels && mask ? getResultOrigin(pixels, mask, rect) : null;

  if (!(plane && mask && pixels && origin && runtime?.encodePng)) {
    return false;
  }

  const masked = await runtime.encodePng(maskPixels(pixels, origin, mask));
  const src = await blobToDataUrl(masked);
  const current = editor.pixelSelection.current;

  if (
    editor.pixelSelection.getMask() !== mask ||
    (revision !== undefined && current?.revision !== revision)
  ) {
    return false;
  }

  editor.run(() => {
    insertLayerAbove(
      editor,
      createPlaneImageNode(editor, plane, { rect: mask.rect, src }, name),
      getPlaneInsertion(editor, plane)
    );
  });
  return true;
};

/**
 * Generative Fill: sends the plane composite and selection mask to the
 * host, then applies the result unless the selection moved on meanwhile.
 */
export const requestEdit = async (
  editor: Editor,
  prompt: string,
  { signal }: { signal?: AbortSignal } = {}
): Promise<SelectionEditResult> => {
  const editSelection = editor.pixelSelectionHost?.editSelection;
  const current = editor.pixelSelection.current;

  if (
    !(editSelection && current && editor.pixelSelection.getMask()) ||
    editor.pixelSelection.isQuickMask
  ) {
    return "unavailable";
  }

  const [image, mask] = await Promise.all([
    exportPlaneImage(editor),
    exportMask(editor),
  ]);

  if (!(image && mask)) {
    return "failed";
  }

  let result: Blob;

  try {
    result = await editSelection({
      image,
      mask: mask.png,
      planeId: mask.planeId,
      prompt,
      rect: mask.rect,
      signal,
    });
  } catch (error) {
    if (
      signal?.aborted ||
      (error instanceof Error && error.name === "AbortError")
    ) {
      return "cancelled";
    }

    throw error;
  }

  if (signal?.aborted) {
    return "cancelled";
  }

  if (editor.pixelSelection.current?.revision !== current.revision) {
    return "stale";
  }

  return (await applyEdit(editor, result, {
    name: `Generative Fill: ${prompt}`,
    rect: mask.rect,
    revision: current.revision,
  }))
    ? "applied"
    : "stale";
};

// Store order is paint order.
const getPlaneRasters = (editor: Editor, planeId: string) =>
  editor.nodes.filter(
    (node: NodeDocument) =>
      node.type === "image" &&
      isOnPlane(editor, node, planeId) &&
      editor.isNodeEffectivelyVisible(node.id)
  );

// A result sized like the plane sits at its origin; one sized like `rect`
// (or the selection bounds) sits there.
const getResultOrigin = (
  pixels: RasterPlanePixels,
  mask: SelectionMask,
  rect: RasterRect | undefined
) => {
  if (pixels.width === mask.planeWidth && pixels.height === mask.planeHeight) {
    return { x: 0, y: 0 };
  }

  const placed = rect ?? mask.rect;

  return pixels.width === placed.width && pixels.height === placed.height
    ? { x: placed.x, y: placed.y }
    : null;
};

const maskPixels = (
  pixels: RasterPlanePixels,
  origin: { x: number; y: number },
  mask: SelectionMask
): RasterPlanePixels => {
  const { rect } = mask;
  const data = new Uint8ClampedArray(rect.width * rect.height * 4);

  for (let y = 0; y < rect.height; y += 1) {
    const sourceY = rect.y + y - origin.y;

    for (let x = 0; x < rect.width; x += 1) {
      const sourceX = rect.x + x - origin.x;
      const coverage = mask.data[y * rect.width + x];

      if (
        coverage === 0 ||
        sourceX < 0 ||
        sourceY < 0 ||
        sourceX >= pixels.width ||
        sourceY >= pixels.height
      ) {
        continue;
      }

      const from = (sourceY * pixels.width + sourceX) * 4;
      const to = (y * rect.width + x) * 4;

      data[to] = pixels.data[from];
      data[to + 1] = pixels.data[from + 1];
      data[to + 2] = pixels.data[from + 2];
      data[to + 3] = (pixels.data[from + 3] * coverage) / 255;
    }
  }

  return { data, height: rect.height, width: rect.width };
};
