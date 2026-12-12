import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { multiplyMatrix } from "../../selection/transform/node-transform-matrix";
import { transformContours } from "./mask-link";
import { isWholePixelShift, translation } from "./mask-matrices";
import type { Matrix } from "./mask-plan";
import { resampleGrid } from "./mask-plane";
import { encodeMaskPng } from "./mask-png";
import { fromMatrixArray, toMatrixArray } from "./mask-space";
import type { MaskableNode } from "./mask-target";

export {
  flipAbout,
  rotateAbout,
  scaleAbout,
  translation,
} from "./mask-matrices";

type MaskPart = "mask" | "vectorMask";

const MASK_PARTS: readonly MaskPart[] = ["mask", "vectorMask"];

export const shiftMask = (
  editor: Editor,
  node: NodeDocument,
  dx: number,
  dy: number
) =>
  dx === 0 && dy === 0
    ? {}
    : transformLinkedMasks(editor, node, translation(dx, dy));

export const scaleMask = (
  editor: Editor,
  node: NodeDocument,
  scaleX: number,
  scaleY: number
) =>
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

export const getContentScale = (before: NodeDocument, after: NodeDocument) => {
  const ratio = (next: number, previous: number) =>
    previous > 0 && Number.isFinite(next / previous) ? next / previous : 1;
  let scale: { x: number; y: number } | null = null;

  if (before.type === "shape" && after.type === "shape") {
    scale = {
      x: ratio(after.width, before.width),
      y: ratio(after.height, before.height),
    };
  } else if (before.type === "image" && after.type === "image") {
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
  } else if (before.type === "text" && after.type === "text") {
    const size = ratio(after.fontSize, before.fontSize);
    scale = { x: size, y: size };
  }

  return scale && (scale.x !== 1 || scale.y !== 1) ? scale : null;
};

export const carryMasks = (
  editor: Editor,
  rootIds: readonly string[],
  matrix: Matrix
) => {
  applyPatches(editor, getCarriedMasks(editor, rootIds, matrix));
};

export const offsetCopiedMasks = (
  editor: Editor,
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

export const scaleResizedMasks = (
  editor: Editor,
  baseNodes: Iterable<NodeDocument>
) => {
  const patches = new Map<string, Record<string, unknown>>();

  for (const base of baseNodes) {
    const node = editor.getNode(base.id);
    const scale = node ? getContentScale(base, node) : null;

    if (node && scale) {
      patches.set(node.id, scaleMask(editor, node, scale.x, scale.y));
    }
  }

  applyPatches(editor, patches);
};

const applyPatches = (
  editor: Editor,
  patches: ReadonlyMap<string, Record<string, unknown>>
) => {
  for (const [nodeId, patch] of patches) {
    if (Object.keys(patch).length > 0) {
      editor.getState().updateNodeById(nodeId, (node: NodeDocument) => ({
        ...node,
        ...patch,
      }));
    }
  }
};

const getCarriedMasks = (
  editor: Editor,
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

const getCarriedNodeMasks = (
  editor: Editor,
  node: NodeDocument,
  matrix: Matrix,
  isRoot: boolean
) => {
  const maskable = node as MaskableNode;
  const patch: Record<string, unknown> = {};

  for (const part of MASK_PARTS) {
    const mask = maskable[part];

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
      patch[part] = transformMaskPart(editor, maskable, part, matrix);
    }
  }

  return patch;
};

const hasDocumentContentSpace = (editor: Editor, node: NodeDocument) =>
  node.type === "group" ||
  (node.type === "vector" && !editor.getNodeGeometry(node.id));

const transformLinkedMasks = (
  editor: Editor,
  node: NodeDocument,
  matrix: Matrix
) => {
  const maskable = node as MaskableNode;
  const patch: Record<string, unknown> = {};

  for (const part of MASK_PARTS) {
    if (maskable[part]?.linked) {
      patch[part] = transformMaskPart(editor, maskable, part, matrix);
    }
  }

  return patch;
};

const transformMaskPart = (
  editor: Editor,
  node: MaskableNode,
  part: MaskPart,
  matrix: Matrix
) => {
  if (part === "vectorMask") {
    const vectorMask = node.vectorMask;
    return vectorMask
      ? {
          ...vectorMask,
          contours: transformContours(vectorMask.contours, matrix),
        }
      : null;
  }

  const mask = node.mask;

  if (!mask) {
    return null;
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
