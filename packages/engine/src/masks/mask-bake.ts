import type { RasterHistoryPatch } from "../raster/contracts";
import {
  applyMatrixToPoint,
  invertMatrix,
  multiplyMatrix,
} from "../transform/node-transform-matrix";
import {
  decodeImagePixels,
  getPixelToLocal,
  type ImagePixels,
  readImagePixels,
  writeImagePixels,
} from "./image-pixels";
import { NEW_MASK_SETTINGS } from "./mask-link";
import {
  blurPlane,
  type MaskPlane,
  resampleGrid,
  sampleBilinear,
} from "./mask-plane";
import { encodeMaskPng, getAlphaChannel } from "./mask-png";
import { getContentMatrix, getMaskMatrix } from "./mask-space";
import { getMaskableNode } from "./mask-target";

// From Transparency: the image's alpha moves into a new mask and the image
// becomes opaque, so painting the mask white can bring back what was
// transparent. One undo step. Images the editor cannot read synchronously
// are decoded first; the result is false only if that decode fails.
export const addMaskFromTransparency = (editor, node) => {
  if (node.type !== "image") {
    return false;
  }

  return withImagePixels(editor, node, (pixels) => {
    const plane = resampleGrid(
      getAlphaChannel(pixels),
      getPixelToLocal(pixels),
      0
    );

    if (!plane) {
      return false;
    }

    const mask = {
      ...NEW_MASK_SETTINGS,
      assetId: null,
      bounds: plane.bounds,
      outside: 0 as const,
      src: encodeMaskPng(plane),
    };

    for (let index = 3; index < pixels.data.length; index += 4) {
      pixels.data[index] = 255;
    }

    editor.maskSurfaces.install(node.id, mask, plane);
    return bakeImage(editor, node, pixels, mask, "mask from transparency");
  });
};

// Apply: multiplies the image's alpha by the mask (feather and density
// included) and removes the mask. Raster images only; decodes like From
// Transparency.
export const applyMask = (editor, nodeId = editor.activeLayerId) => {
  const node = getMaskableNode(editor, nodeId);

  if (!(node?.type === "image" && node.mask)) {
    return false;
  }

  if (!node.mask.enabled || node.mask.density === 0) {
    return bakeImage(editor, node, null, null, "apply mask");
  }

  const sample = getMaskSampler(editor, node);
  const fromDocument = invertMatrix(getMaskMatrix(editor, node, node.mask));

  if (!(sample && fromDocument)) {
    return false;
  }

  return withImagePixels(editor, node, (pixels) => {
    const toMask = multiplyMatrix(
      fromDocument,
      multiplyMatrix(getContentMatrix(editor, node), getPixelToLocal(pixels))
    );
    const density = node.mask.density;

    for (let row = 0; row < pixels.height; row += 1) {
      for (let column = 0; column < pixels.width; column += 1) {
        const point = applyMatrixToPoint(toMask, {
          x: column + 0.5,
          y: row + 0.5,
        });
        const value = 1 - density + (density * sample(point.x, point.y)) / 255;
        const alpha = (row * pixels.width + column) * 4 + 3;

        pixels.data[alpha] *= value;
      }
    }

    return bakeImage(editor, node, pixels, null, "apply mask");
  });
};

// Runs `bake` on the image's pixels now when they are readable, otherwise
// after decoding them, as long as the node is still the one that was asked.
const withImagePixels = (
  editor,
  node,
  bake: (pixels: ImagePixels) => boolean
): boolean | Promise<boolean> => {
  const pixels = readImagePixels(editor, node);

  if (pixels) {
    return bake(pixels);
  }

  return decodeImagePixels(node).then((decoded) =>
    decoded && editor.getNode(node.id) === node ? bake(decoded) : false
  );
};

// One step: new image pixels (a surface swap effect, or a new PNG when
// nothing is resident) and the mask change.
const bakeImage = (
  editor,
  node,
  pixels: ImagePixels | null,
  mask,
  name: string
) => {
  const mark = editor.markHistoryStep(name);
  let patch: RasterHistoryPatch | null = null;

  editor.run(() => {
    patch = pixels ? writeImagePixels(editor, node, pixels) : null;
    editor
      .getState()
      .updateNodeById(node.id, (current) => ({ ...current, mask }));
  });
  editor.commitHistoryStep(mark, patch);
  return true;
};

// The mask's value at a mask-space point after feathering, bilinear.
const getMaskSampler = (editor, node) => {
  const { feather, outside } = node.mask;
  const plane: MaskPlane | null = editor.maskSurfaces.get(node.id, node.mask);

  if (!plane) {
    return node.mask.src ? null : () => outside;
  }

  const { bounds, data } = blurPlane(plane, feather / 2, outside);
  const grid = { data, height: bounds.height, width: bounds.width };

  return (x: number, y: number) =>
    sampleBilinear(grid, x - bounds.x - 0.5, y - bounds.y - 0.5, outside);
};
