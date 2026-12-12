import {
  type LayerMaskDocument,
  MAX_MASK_FEATHER,
  type VectorContourDocument,
  type VectorMaskDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import {
  applyMatrixToPoint,
  invertMatrix,
  multiplyMatrix,
} from "../../selection/transform/node-transform-matrix";
import type { Matrix } from "./mask-plan";
import { resampleGrid } from "./mask-plane";
import { encodeMaskPng } from "./mask-png";
import { fromMatrixArray, getContentMatrix, toMatrixArray } from "./mask-space";
import type { MaskableNode } from "./mask-target";

export const NEW_MASK_SETTINGS = {
  density: 1,
  enabled: true,
  feather: 0,
  linked: true,
  placement: null,
};

export interface MaskSettingsPatch {
  density?: number;
  enabled?: boolean;
  feather?: number;
  linked?: boolean;
}

// Applies a settings patch to either mask kind, keeping linked ⇔ no
// placement: unlinking captures the mask's full document matrix so it stays
// put; relinking folds that matrix back into the layer's content space,
// resampling painted pixels once when it is not the identity.
export const patchMaskSettings = <
  TMask extends LayerMaskDocument | VectorMaskDocument,
>(
  editor: Editor,
  node: MaskableNode,
  mask: TMask,
  patch: MaskSettingsPatch
): TMask => {
  const next: TMask = {
    ...mask,
    ...(patch.enabled === undefined ? {} : { enabled: patch.enabled }),
    ...(patch.density === undefined
      ? {}
      : { density: clamp(patch.density, 0, 1) }),
    ...(patch.feather === undefined
      ? {}
      : { feather: clamp(patch.feather, 0, MAX_MASK_FEATHER) }),
  };

  if (patch.linked === undefined || patch.linked === mask.linked) {
    return next;
  }

  if (!patch.linked) {
    return {
      ...next,
      linked: false,
      placement: toMatrixArray(getContentMatrix(editor, node)),
    };
  }

  const relinked: TMask = { ...next, linked: true, placement: null };
  const fromDocument = invertMatrix(getContentMatrix(editor, node));

  if (!(fromDocument && mask.placement)) {
    return relinked;
  }

  const toContent = multiplyMatrix(
    fromDocument,
    fromMatrixArray(mask.placement)
  );

  if (isIdentity(toContent)) {
    return relinked;
  }

  if ("contours" in mask) {
    return {
      ...relinked,
      contours: transformContours(mask.contours, toContent),
    };
  }

  // Pixels the editor cannot decode cannot move into content space, so the
  // mask stays unlinked where it is.
  return (
    (resampleLayerMask(
      editor,
      node,
      relinked as LayerMaskDocument,
      toContent
    ) as TMask | null) ?? next
  );
};

const resampleLayerMask = (
  editor: Editor,
  node: MaskableNode,
  mask: LayerMaskDocument,
  toContent: Matrix
): LayerMaskDocument | null => {
  const currentMask = node.mask;
  const plane = currentMask
    ? editor.maskSurfaces.get(node.id, currentMask)
    : null;

  if (!plane) {
    return currentMask?.src ? null : mask;
  }

  const resampled = resampleGrid(
    {
      data: plane.data,
      height: plane.bounds.height,
      width: plane.bounds.width,
    },
    multiplyMatrix(toContent, {
      a: 1,
      b: 0,
      c: 0,
      d: 1,
      e: plane.bounds.x,
      f: plane.bounds.y,
    }),
    mask.outside
  );

  if (!resampled) {
    return null;
  }

  const next = {
    ...mask,
    bounds: resampled.bounds,
    src: encodeMaskPng(resampled),
  };

  editor.maskSurfaces.install(node.id, next, resampled);
  return next;
};

// Contour handles are offsets from their point, so they take only the
// linear part of the matrix.
export const transformContours = (
  contours: readonly VectorContourDocument[],
  matrix: Matrix
): VectorContourDocument[] => {
  const linear = { ...matrix, e: 0, f: 0 };

  return contours.map((contour) => ({
    ...contour,
    segments: contour.segments.map((segment) => ({
      ...segment,
      handleIn: applyMatrixToPoint(linear, segment.handleIn),
      handleOut: applyMatrixToPoint(linear, segment.handleOut),
      point: applyMatrixToPoint(matrix, segment.point),
    })),
  }));
};

const isIdentity = (matrix: Matrix) =>
  Math.abs(matrix.a - 1) < 1e-9 &&
  Math.abs(matrix.b) < 1e-9 &&
  Math.abs(matrix.c) < 1e-9 &&
  Math.abs(matrix.d - 1) < 1e-9 &&
  Math.abs(matrix.e) < 1e-9 &&
  Math.abs(matrix.f) < 1e-9;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
