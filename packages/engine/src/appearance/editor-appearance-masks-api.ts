import type { Editor } from "../editor";
import {
  getClippingAction as getEditorClippingAction,
  toggleClipping as toggleEditorClipping,
} from "./masks/clipping";
import {
  addMask as addEditorMask,
  canAddMask as canAddEditorMask,
  deleteMask as deleteEditorMask,
  invertMask as invertEditorMask,
  type MaskSource,
  setMask as setEditorMask,
} from "./masks/layer-mask-commands";
import {
  getLayerMaskState as getEditorLayerMaskState,
  type LayerMaskState,
} from "./masks/layer-mask-state";
import { applyMask as applyEditorMask } from "./masks/mask-bake";
import type { MaskSettingsPatch } from "./masks/mask-link";
import { moveMask as moveEditorMask } from "./masks/mask-move";
import type { MaskPlane } from "./masks/mask-plane";
import type { MaskPixelsListener } from "./masks/mask-surfaces";
import {
  editMask as editEditorMask,
  getMaskTarget as getEditorMaskTarget,
  getMaskView as getEditorMaskView,
  type MaskPart,
  type MaskTarget,
  viewMask as viewEditorMask,
} from "./masks/mask-target";
import { transferMask } from "./masks/transfer-mask";
import {
  addVectorMask as addEditorVectorMask,
  deleteVectorMask as deleteEditorVectorMask,
  getVectorMaskPlan,
  setVectorMask as setEditorVectorMask,
  type VectorMaskSource,
} from "./masks/vector-mask-commands";
export interface EditorAppearanceMasksApi {
  transfer(
    from: string,
    to: string,
    part: "mask" | "vectorMask",
    copy: boolean
  ): boolean;
  add(from: MaskSource, nodeId?: string | null): boolean | Promise<boolean>;
  addVector(from: VectorMaskSource, nodeId?: string): boolean;
  apply(nodeId?: string | null): boolean | Promise<boolean>;
  canAdd(from: MaskSource, nodeId?: string | null): boolean;
  canAddVector(from: VectorMaskSource, nodeId?: string): boolean;
  delete(nodeId?: string | null): boolean;
  deleteVector(nodeId?: string | null): boolean;
  edit(part: MaskPart, nodeId?: string | null): boolean;
  getClippingAction(nodeIds?: string[]): "create" | "release" | null;
  getLayerState(nodeId: string): LayerMaskState | null;
  getPixels(nodeId: string): MaskPlane | null;
  getTarget(): MaskTarget | null;
  getView(): string | null;
  invert(nodeId?: string | null): boolean;
  move(delta: { x: number; y: number }, nodeId?: string | null): boolean;
  set(patch: MaskSettingsPatch, nodeId?: string | null): boolean;
  setVector(
    patch: MaskSettingsPatch & { invert?: boolean },
    nodeId?: string | null
  ): boolean;
  subscribePixels(listener: MaskPixelsListener): () => void;
  toggleClipping(nodeIds?: string[]): boolean;
  view(nodeId: string | null): boolean;
}

export const createEditorAppearanceMasksApi = (
  editor: Editor
): EditorAppearanceMasksApi => ({
  transfer: (from, to, part, copy) =>
    transferMask(editor, { from, to, part, copy }),
  add(from, nodeId) {
    return addEditorMask(
      editor,
      from,
      nodeId === undefined ? editor.nodes.activeLayerId : nodeId
    );
  },

  canAdd(from, nodeId) {
    return canAddEditorMask(
      editor,
      from,
      nodeId === undefined ? editor.nodes.activeLayerId : nodeId
    );
  },

  delete(nodeId) {
    return deleteEditorMask(
      editor,
      nodeId === undefined ? editor.nodes.activeLayerId : nodeId
    );
  },

  apply(nodeId) {
    return applyEditorMask(
      editor,
      nodeId === undefined ? editor.nodes.activeLayerId : nodeId
    );
  },

  set(patch, nodeId) {
    return setEditorMask(
      editor,
      patch,
      nodeId === undefined ? editor.nodes.activeLayerId : nodeId
    );
  },

  invert(nodeId) {
    return invertEditorMask(
      editor,
      nodeId === undefined ? editor.nodes.activeLayerId : nodeId
    );
  },

  addVector(from, nodeId) {
    return addEditorVectorMask(editor, from, nodeId);
  },

  canAddVector(from, nodeId) {
    return getVectorMaskPlan(editor, from, nodeId) !== null;
  },

  deleteVector(nodeId) {
    return deleteEditorVectorMask(
      editor,
      nodeId === undefined ? editor.nodes.activeLayerId : nodeId
    );
  },

  setVector(patch, nodeId) {
    return setEditorVectorMask(
      editor,
      patch,
      nodeId === undefined ? editor.nodes.activeLayerId : nodeId
    );
  },

  toggleClipping(nodeIds) {
    return toggleEditorClipping(editor, nodeIds ?? editor.selection.ids);
  },

  getClippingAction(nodeIds) {
    return getEditorClippingAction(editor, nodeIds ?? editor.selection.ids);
  },

  move(delta, nodeId) {
    return moveEditorMask(
      editor,
      delta,
      nodeId === undefined ? editor.nodes.activeLayerId : nodeId
    );
  },

  edit(part, nodeId) {
    return editEditorMask(
      editor,
      part,
      nodeId === undefined ? editor.nodes.activeLayerId : nodeId
    );
  },

  view(nodeId) {
    return viewEditorMask(editor, nodeId);
  },

  getTarget() {
    return getEditorMaskTarget(editor);
  },

  getView() {
    return getEditorMaskView(editor);
  },

  getPixels(nodeId) {
    const node = editor.nodes.get(nodeId);
    return editor.maskSurfaces.get(
      nodeId,
      node && "mask" in node ? node.mask : null
    );
  },

  subscribePixels(listener) {
    return editor.maskSurfaces.subscribe(listener);
  },

  getLayerState(nodeId) {
    return getEditorLayerMaskState(editor, nodeId);
  },
});
