import type { LayerMaskDocument, NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import {
  invertMatrix,
  multiplyMatrix,
} from "../../selection/transform/node-transform-matrix";
import { addMaskFromTransparency } from "./mask-bake";
import {
  type MaskSettingsPatch,
  NEW_MASK_SETTINGS,
  patchMaskSettings,
} from "./mask-link";
import type { Matrix } from "./mask-plan";
import { resampleGrid, trimPlane, type ValueGrid } from "./mask-plane";
import { encodeMaskPng } from "./mask-png";
import { getSelectionCoverage } from "./mask-selection";
import { getContentMatrix } from "./mask-space";
import { getMaskableNode, type MaskableNode } from "./mask-target";

// 8-bit selection coverage and where its pixels sit: `matrix` takes coverage
// pixel (column, row) to document space. `getSelectionCoverage` adapts the
// Pixel Selection.
export interface SelectionCoverage extends ValueGrid {
  matrix: Matrix;
}

export type MaskSource =
  | "hide"
  | "reveal"
  | "selection"
  | "transparency"
  | { coverage: SelectionCoverage };

const UNPAINTED_BOUNDS = { height: 0, width: 0, x: 0, y: 0 };

// Adds a layer mask and makes it the edit target, as Photoshop does. Reveal
// and Hide allocate no pixels until the first stroke.
export const addMask = (
  editor: Editor,
  from: MaskSource,
  nodeId: string | null | undefined = editor.activeLayerId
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

  if (from === "selection") {
    return target(addMaskFromSelection(editor, node));
  }

  if (from !== "transparency") {
    return target(setNodeMask(editor, node.id, getNewMask(editor, node, from)));
  }

  const added = addMaskFromTransparency(editor, node);
  return typeof added === "boolean" ? target(added) : added.then(target);
};

export const canAddMask = (
  editor: Editor,
  from: MaskSource,
  nodeId: string | null | undefined = editor.activeLayerId
) => {
  const node = getMaskableNode(editor, nodeId);

  return Boolean(
    node &&
    !node.mask &&
    (from !== "selection" || getSelectionCoverage(editor, node.id))
  );
};

// Photoshop's Add Layer Mask with a selection: Reveal Selection, which
// consumes the selection in the same undo step.
const addMaskFromSelection = (editor: Editor, node: MaskableNode) => {
  const coverage = getSelectionCoverage(editor, node.id);

  if (!coverage) {
    return false;
  }

  const mark = editor.markHistoryStep("add mask");
  const mask = getNewMask(editor, node, { coverage });

  editor
    .getState()
    .updateNodeById(node.id, (next: NodeDocument) => ({ ...next, mask }));
  editor.commitHistoryStep(mark, editor.pixelSelection.deselectInStep());
  return true;
};

export const deleteMask = (
  editor: Editor,
  nodeId: string | null | undefined = editor.activeLayerId
) => {
  const node = getMaskableNode(editor, nodeId);

  return Boolean(node?.mask) && setNodeMask(editor, node!.id, null);
};

export const setMask = (
  editor: Editor,
  patch: MaskSettingsPatch,
  nodeId: string | null | undefined = editor.activeLayerId
) => {
  const node = getMaskableNode(editor, nodeId);

  return Boolean(
    node?.mask &&
    setNodeMask(
      editor,
      node.id,
      patchMaskSettings(editor, node, node.mask, patch)
    )
  );
};

// Destructive, like Photoshop: painted values flip in place (inverting is
// its own undo) and Reveal All becomes Hide All.
export const invertMask = (
  editor: Editor,
  nodeId: string | null | undefined = editor.activeLayerId
) => {
  const node = getMaskableNode(editor, nodeId);
  const mask = node?.mask;

  if (!(node && mask)) {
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
  const nextOutside: 0 | 255 = mask.outside === 255 ? 0 : 255;
  setNodeMask(editor, node.id, { ...mask, outside: nextOutside });
  editor.commitHistoryStep(mark, plane ? { redo: invert, undo: invert } : null);
  return true;
};

const setNodeMask = (
  editor: Editor,
  nodeId: string,
  mask: LayerMaskDocument | null
) => {
  editor.run(() => {
    editor
      .getState()
      .updateNodeById(nodeId, (node: NodeDocument) => ({ ...node, mask }));
  });
  return true;
};

const getNewMask = (
  editor: Editor,
  node: MaskableNode,
  from: Exclude<MaskSource, "selection" | "transparency">
): LayerMaskDocument => {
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
  const mask: LayerMaskDocument = {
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
