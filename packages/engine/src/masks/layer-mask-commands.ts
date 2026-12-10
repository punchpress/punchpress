import {
  invertMatrix,
  multiplyMatrix,
} from "../transform/node-transform-matrix";
import { addMaskFromTransparency } from "./mask-bake";
import {
  type MaskSettingsPatch,
  NEW_MASK_SETTINGS,
  patchMaskSettings,
} from "./mask-link";
import type { Matrix } from "./mask-plan";
import { resampleGrid, trimPlane, type ValueGrid } from "./mask-plane";
import { encodeMaskPng } from "./mask-png";
import { getContentMatrix } from "./mask-space";
import { getMaskableNode } from "./mask-target";

// 8-bit selection coverage and where its pixels sit: `matrix` takes coverage
// pixel (column, row) to document space. A pp-selection `SelectionMask`
// adapts as `{ data, width: rect.width, height: rect.height, matrix:
// planeToDocument · translate(rect.x, rect.y) }`.
export interface SelectionCoverage extends ValueGrid {
  matrix: Matrix;
}

export type MaskSource =
  | "hide"
  | "reveal"
  | "transparency"
  | { coverage: SelectionCoverage };

const UNPAINTED_BOUNDS = { height: 0, width: 0, x: 0, y: 0 };

// Adds a layer mask and makes it the edit target, as Photoshop does. Reveal
// and Hide allocate no pixels until the first stroke.
export const addMask = (
  editor,
  from: MaskSource,
  nodeId = editor.activeLayerId
) => {
  const node = getMaskableNode(editor, nodeId);

  if (!node || node.mask) {
    return false;
  }

  const target = (added: boolean) => {
    if (added) {
      editor.getState().setMaskTarget({ nodeId: node.id, part: "mask" });
    }

    return added;
  };

  if (from !== "transparency") {
    return target(setNodeMask(editor, node.id, getNewMask(editor, node, from)));
  }

  const added = addMaskFromTransparency(editor, node);
  return typeof added === "boolean" ? target(added) : added.then(target);
};

export const deleteMask = (editor, nodeId = editor.activeLayerId) => {
  const node = getMaskableNode(editor, nodeId);

  return Boolean(node?.mask) && setNodeMask(editor, node.id, null);
};

export const setMask = (
  editor,
  patch: MaskSettingsPatch,
  nodeId = editor.activeLayerId
) => {
  const node = getMaskableNode(editor, nodeId);

  return (
    Boolean(node?.mask) &&
    setNodeMask(
      editor,
      node.id,
      patchMaskSettings(editor, node, node.mask, patch)
    )
  );
};

// Destructive, like Photoshop: painted values flip in place (inverting is
// its own undo) and Reveal All becomes Hide All.
export const invertMask = (editor, nodeId = editor.activeLayerId) => {
  const node = getMaskableNode(editor, nodeId);
  const mask = node?.mask;

  if (!mask) {
    return false;
  }

  const plane = editor.maskSurfaces.get(node.id, mask);

  if (mask.src && !plane) {
    return false;
  }

  const mark = editor.markHistoryStep("invert mask");
  const invert = () => {
    if (plane) {
      for (let index = 0; index < plane.data.length; index += 1) {
        plane.data[index] = 255 - plane.data[index];
      }
      editor.maskSurfaces.markEdited(node.id, plane);
    }
  };

  invert();
  setNodeMask(editor, node.id, { ...mask, outside: 255 - mask.outside });
  editor.commitHistoryStep(mark, plane ? { redo: invert, undo: invert } : null);
  return true;
};

export const setNodeMask = (editor, nodeId: string, mask) => {
  editor.run(() => {
    editor.getState().updateNodeById(nodeId, (node) => ({ ...node, mask }));
  });
  return true;
};

const getNewMask = (
  editor,
  node,
  from: Exclude<MaskSource, "transparency">
) => {
  if (typeof from === "string") {
    return {
      ...NEW_MASK_SETTINGS,
      assetId: null,
      bounds: UNPAINTED_BOUNDS,
      outside: from === "reveal" ? 255 : 0,
    };
  }

  const toMask = invertMatrix(getContentMatrix(editor, node));
  const plane = toMask
    ? resampleGrid(
        from.coverage,
        multiplyMatrix(toMask, from.coverage.matrix),
        0
      )
    : null;
  const trimmed = plane && trimPlane(plane, 0);
  const mask = {
    ...NEW_MASK_SETTINGS,
    assetId: null,
    bounds: trimmed?.bounds ?? UNPAINTED_BOUNDS,
    outside: 0 as const,
    ...(trimmed ? { src: encodeMaskPng(trimmed) } : {}),
  };

  if (trimmed) {
    editor.maskSurfaces.install(node.id, mask, trimmed);
  }

  return mask;
};
