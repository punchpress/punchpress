import { multiplyMatrix } from "../transform/node-transform-matrix";
import { transformContours } from "./mask-link";
import type { Matrix } from "./mask-plan";
import { resampleGrid } from "./mask-plane";
import { encodeMaskPng } from "./mask-png";
import { fromMatrixArray, toMatrixArray } from "./mask-space";

type MaskPart = "mask" | "vectorMask";

const MASK_PARTS: readonly MaskPart[] = ["mask", "vectorMask"];

// A linked mask lives in its layer's content space, so geometry edits that
// move or rescale that space carry the mask with them. Unlinked masks stay
// where they are in the document. Each helper returns a node patch, empty
// when no mask moves.

// Crop and stroke-driven frame growth move an image's content origin by
// (dx, dy). Whole-pixel shifts share the resident buffer.
export const shiftMask = (editor, node, dx: number, dy: number) =>
  dx === 0 && dy === 0
    ? {}
    : transformLinkedMasks(editor, node, translation(dx, dy));

// Resizes that scale a layer's content about its local origin (image
// resample, shape width and height, text size) scale its linked masks.
export const scaleMask = (editor, node, scaleX: number, scaleY: number) =>
  scaleX === 1 && scaleY === 1
    ? {}
    : transformLinkedMasks(editor, node, {
        a: scaleX,
        b: 0,
        c: 0,
        d: scaleY,
        e: 0,
        f: 0,
      });

// How much a resize scaled a leaf's content space, or null when its content
// space did not change size (paths and vectors scale through their
// transform, which linked masks already follow).
export const getContentScale = (before, after) => {
  const ratio = (next: number, previous: number) =>
    previous > 0 && Number.isFinite(next / previous) ? next / previous : 1;
  let scale: { x: number; y: number } | null = null;

  if (before.type === "shape") {
    scale = {
      x: ratio(after.width, before.width),
      y: ratio(after.height, before.height),
    };
  } else if (before.type === "image") {
    scale = {
      x: ratio(
        after.baseWidth ?? after.width,
        before.baseWidth ?? before.width
      ),
      y: ratio(
        after.baseHeight ?? after.height,
        before.baseHeight ?? before.height
      ),
    };
  } else if (before.type === "text") {
    const size = ratio(after.fontSize, before.fontSize);
    scale = { x: size, y: size };
  }

  return scale && (scale.x !== 1 || scale.y !== 1) ? scale : null;
};

// Writes `getCarriedMasks`; call inside the transform's history step.
export const carryMasks = (
  editor,
  rootIds: readonly string[],
  matrix: Matrix
) => {
  applyPatches(editor, getCarriedMasks(editor, rootIds, matrix));
};

// Copies land `offset` from their sources with every node transform
// shifted, so the masks outside node-local space shift too: linked masks of
// groups and child-path vectors, and every unlinked placement, the copied
// roots' own included. Call inside the copy's history step.
export const offsetCopiedMasks = (
  editor,
  rootIds: readonly string[],
  offset: { x: number; y: number }
) => {
  if (offset.x !== 0 || offset.y !== 0) {
    applyPatches(
      editor,
      getCarriedMasks(editor, rootIds, translation(offset.x, offset.y), {
        carryRootPlacements: true,
      })
    );
  }
};

// After a resize: scales each resized leaf's linked masks by how much its
// content space grew, comparing the node before the gesture with now.
export const scaleResizedMasks = (editor, baseNodes: Iterable<any>) => {
  const patches = new Map<string, Record<string, unknown>>();

  for (const base of baseNodes) {
    const node = editor.getNode(base.id);
    const scale = node ? getContentScale(base, node) : null;

    if (scale) {
      patches.set(node.id, scaleMask(editor, node, scale.x, scale.y));
    }
  }

  applyPatches(editor, patches);
};

const applyPatches = (
  editor,
  patches: ReadonlyMap<string, Record<string, unknown>>
) => {
  for (const [nodeId, patch] of patches) {
    if (Object.keys(patch).length > 0) {
      editor
        .getState()
        .updateNodeById(nodeId, (node) => ({ ...node, ...patch }));
    }
  }
};

// Masks carried along when the layers under `rootIds` move by `matrix` in
// document space. Groups (and vectors drawing child paths) push transforms
// to their children and keep their own masks in document space, so their
// linked masks take the matrix. Unlinked masks inside the moved layers take
// it too; a moved layer's own unlinked mask stays put, as in Photoshop.
const getCarriedMasks = (
  editor,
  rootIds: readonly string[],
  matrix: Matrix,
  { carryRootPlacements = false } = {}
) => {
  const patches = new Map<string, Record<string, unknown>>();
  const nested = new Set<string>();
  const collectNested = (nodeId: string) => {
    for (const childId of editor.getChildNodeIds(nodeId)) {
      nested.add(childId);
      collectNested(childId);
    }
  };
  const visit = (nodeId: string) => {
    if (patches.has(nodeId)) {
      return;
    }

    const node = editor.getNode(nodeId);
    patches.set(
      nodeId,
      node
        ? getCarriedNodeMasks(
            editor,
            node,
            matrix,
            !(carryRootPlacements || nested.has(nodeId))
          )
        : {}
    );

    for (const childId of editor.getChildNodeIds(nodeId)) {
      visit(childId);
    }
  };

  rootIds.forEach(collectNested);
  rootIds.forEach(visit);

  return new Map(
    [...patches].filter(([, patch]) => Object.keys(patch).length > 0)
  );
};

const getCarriedNodeMasks = (editor, node, matrix: Matrix, isRoot: boolean) => {
  const patch: Record<string, unknown> = {};

  for (const part of MASK_PARTS) {
    const mask = node[part];

    if (!mask) {
      continue;
    }

    if (!mask.linked && mask.placement) {
      if (!isRoot) {
        patch[part] = {
          ...mask,
          placement: toMatrixArray(
            multiplyMatrix(matrix, fromMatrixArray(mask.placement))
          ),
        };
      }
    } else if (hasDocumentContentSpace(editor, node)) {
      patch[part] = transformMaskPart(editor, node, part, matrix);
    }
  }

  return patch;
};

const hasDocumentContentSpace = (editor, node) =>
  node.type === "group" ||
  (node.type === "vector" && !editor.getNodeGeometry(node.id));

const transformLinkedMasks = (editor, node, matrix: Matrix) => {
  const patch: Record<string, unknown> = {};

  for (const part of MASK_PARTS) {
    if (node[part]?.linked) {
      patch[part] = transformMaskPart(editor, node, part, matrix);
    }
  }

  return patch;
};

// The mask with its mask space mapped through `matrix`: contours exactly,
// painted pixels moved in place on whole-pixel shifts and resampled once
// otherwise. Unpainted masks and pixels the editor cannot decode keep their
// record.
const transformMaskPart = (editor, node, part: MaskPart, matrix: Matrix) => {
  const mask = node[part];

  if (part === "vectorMask") {
    return { ...mask, contours: transformContours(mask.contours, matrix) };
  }

  const plane = editor.maskSurfaces.get(node.id, mask);

  if (isWholePixelShift(matrix) && mask.bounds.width > 0) {
    const bounds = {
      ...mask.bounds,
      x: mask.bounds.x + matrix.e,
      y: mask.bounds.y + matrix.f,
    };
    const next = { ...mask, bounds };

    if (plane) {
      editor.maskSurfaces.install(node.id, next, { bounds, data: plane.data });
    }

    return next;
  }

  if (!plane) {
    return mask;
  }

  const resampled = resampleGrid(
    {
      data: plane.data,
      height: plane.bounds.height,
      width: plane.bounds.width,
    },
    multiplyMatrix(matrix, translation(plane.bounds.x, plane.bounds.y)),
    mask.outside
  );

  if (!resampled) {
    return mask;
  }

  const next = {
    ...mask,
    bounds: resampled.bounds,
    src: encodeMaskPng(resampled),
  };

  editor.maskSurfaces.install(node.id, next, resampled);
  return next;
};

export const translation = (x: number, y: number): Matrix => ({
  a: 1,
  b: 0,
  c: 0,
  d: 1,
  e: x,
  f: y,
});

const isWholePixelShift = (matrix: Matrix) =>
  matrix.a === 1 &&
  matrix.b === 0 &&
  matrix.c === 0 &&
  matrix.d === 1 &&
  Number.isInteger(matrix.e) &&
  Number.isInteger(matrix.f);

// Matrices for the selection transforms, in document space.
export const scaleAbout = (point: { x: number; y: number }, scale: number) => ({
  a: scale,
  b: 0,
  c: 0,
  d: scale,
  e: point.x * (1 - scale),
  f: point.y * (1 - scale),
});

export const rotateAbout = (
  point: { x: number; y: number },
  degrees: number
) => {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);

  return {
    a: cos,
    b: sin,
    c: -sin,
    d: cos,
    e: point.x - (cos * point.x - sin * point.y),
    f: point.y - (sin * point.x + cos * point.y),
  };
};

export const flipAbout = (
  point: { x: number; y: number },
  axis: "horizontal" | "vertical"
) =>
  axis === "horizontal"
    ? { a: -1, b: 0, c: 0, d: 1, e: point.x * 2, f: 0 }
    : { a: 1, b: 0, c: 0, d: -1, e: 0, f: point.y * 2 };
