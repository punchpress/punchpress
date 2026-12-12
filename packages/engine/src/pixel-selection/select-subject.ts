import type { Editor } from "../editor";
import type { RasterPlanePixels } from "../raster/contracts";
import { floodSelect } from "./flood";
import {
  createFullMask,
  invertMask,
  type SelectionMask,
  trimMask,
} from "./mask";
import { regionToMask } from "./region-to-mask";
import { samplePlane } from "./sample-plane";
import { resolveSamplingPlane } from "./sampling-commands";

const BACKGROUND_TOLERANCE = 32;

/**
 * Select > Subject on the plane composite. A host `selectSubject` service
 * decides the subject when present; otherwise the background is flood
 * filled from every border pixel and inverted, which suits subjects on a
 * plain ground. The result is dropped when the plane's document or the
 * selection changed, or the signal aborted, while it was computed.
 */
export const selectSubject = async (
  editor: Editor,
  { planeId, signal }: { planeId?: string; signal?: AbortSignal } = {}
) => {
  const plane = resolveSamplingPlane(editor, planeId);
  const nodes = editor.nodes;
  const selection = editor.pixelSelection.current;
  const pixels = plane
    ? await samplePlane(editor, plane, { sampleAllLayers: true })
    : null;

  if (!(plane && pixels)) {
    return false;
  }

  const mask = await findSubject(editor, pixels, signal).catch((error) => {
    if (signal?.aborted) {
      return null;
    }

    throw error;
  });

  if (
    !mask ||
    signal?.aborted ||
    editor.nodes !== nodes ||
    editor.pixelSelection.current !== selection
  ) {
    return false;
  }

  return editor.pixelSelection.set(mask, {
    historyName: "select subject",
    planeId: plane.id,
  });
};

const findSubject = async (
  editor: Editor,
  pixels: RasterPlanePixels,
  signal?: AbortSignal
): Promise<SelectionMask | null> => {
  const host = editor.pixelSelectionHost?.selectSubject;
  const { decodePng, encodePng } = editor.rasterSurface ?? {};

  if (!(host && decodePng && encodePng)) {
    return findSubjectOnPlainGround(pixels);
  }

  const image = await encodePng(pixels);
  const result = await host({
    height: pixels.height,
    image,
    signal,
    width: pixels.width,
  });
  const subject = await decodePng(result);

  return subject ? toCoverageMask(subject, pixels) : null;
};

const findSubjectOnPlainGround = (pixels: RasterPlanePixels) => {
  const { height, width } = pixels;
  const border = [];

  for (let x = 0; x < width; x += 1) {
    border.push({ x, y: 0 }, { x, y: height - 1 });
  }

  for (let y = 1; y < height - 1; y += 1) {
    border.push({ x: 0, y }, { x: width - 1, y });
  }

  const background = regionToMask(
    floodSelect(pixels, border, {
      contiguous: true,
      tolerance: BACKGROUND_TOLERANCE,
    }),
    true
  );

  return invertMask(background, width, height);
};

// White (red channel times alpha) is the subject; a mask at another size is
// resampled bilinearly onto the plane.
const toCoverageMask = (
  image: RasterPlanePixels,
  plane: { height: number; width: number }
) => {
  const mask = createFullMask(plane.width, plane.height);
  const coverage = (x: number, y: number) => {
    const offset = (y * image.width + x) * 4;

    return (image.data[offset] * image.data[offset + 3]) / 255;
  };

  for (let y = 0; y < plane.height; y += 1) {
    const sourceY = Math.max(
      0,
      Math.min(
        image.height - 1,
        ((y + 0.5) * image.height) / plane.height - 0.5
      )
    );
    const y0 = Math.floor(sourceY);
    const y1 = Math.min(image.height - 1, y0 + 1);
    const ty = sourceY - y0;

    for (let x = 0; x < plane.width; x += 1) {
      const sourceX = Math.max(
        0,
        Math.min(image.width - 1, ((x + 0.5) * image.width) / plane.width - 0.5)
      );
      const x0 = Math.floor(sourceX);
      const x1 = Math.min(image.width - 1, x0 + 1);
      const tx = sourceX - x0;
      const top = coverage(x0, y0) * (1 - tx) + coverage(x1, y0) * tx;
      const bottom = coverage(x0, y1) * (1 - tx) + coverage(x1, y1) * tx;

      mask.data[y * plane.width + x] = top * (1 - ty) + bottom * ty;
    }
  }

  return trimMask(mask);
};
