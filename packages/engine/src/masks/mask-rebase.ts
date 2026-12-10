import { resampleGrid } from "./mask-plane";
import { encodeMaskPng } from "./mask-png";

// A linked image mask lives in the image's sample plane, so geometry edits
// that move or rescale that plane carry the mask with them. Unlinked masks
// stay where they are in the document, and unpainted masks have nothing to
// move. Both helpers return a node patch, empty when the mask stays put.

// Crop and stroke-driven frame growth move the plane's origin by (dx, dy).
// The pixels do not change, so the shifted mask shares the resident buffer.
export const shiftMask = (editor, node, dx: number, dy: number) => {
  const mask = node.mask;

  if (!(mask?.linked && hasPixels(mask)) || (dx === 0 && dy === 0)) {
    return {};
  }

  const bounds = {
    ...mask.bounds,
    x: mask.bounds.x + dx,
    y: mask.bounds.y + dy,
  };
  const next = { ...mask, bounds };
  const plane = editor.maskSurfaces.get(node.id, mask);

  if (plane) {
    editor.maskSurfaces.install(node.id, next, { bounds, data: plane.data });
  }

  return { mask: next };
};

// Resize scales the plane about its origin; the mask resamples with it.
export const scaleMask = (editor, node, scaleX: number, scaleY: number) => {
  const mask = node.mask;
  const plane =
    mask?.linked && hasPixels(mask)
      ? editor.maskSurfaces.get(node.id, mask)
      : null;

  if (!plane || (scaleX === 1 && scaleY === 1)) {
    return {};
  }

  const resampled = resampleGrid(
    {
      data: plane.data,
      height: plane.bounds.height,
      width: plane.bounds.width,
    },
    {
      a: scaleX,
      b: 0,
      c: 0,
      d: scaleY,
      e: plane.bounds.x * scaleX,
      f: plane.bounds.y * scaleY,
    },
    mask.outside
  );

  if (!resampled) {
    return {};
  }

  const next = {
    ...mask,
    bounds: resampled.bounds,
    src: encodeMaskPng(resampled),
  };

  editor.maskSurfaces.install(node.id, next, resampled);
  return { mask: next };
};

const hasPixels = (mask) => mask.bounds.width > 0 && mask.bounds.height > 0;
