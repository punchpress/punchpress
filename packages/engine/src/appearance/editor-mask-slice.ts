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
import {
  getLayerThumbnail as getEditorLayerThumbnail,
  type LayerThumbnail,
} from "./masks/layer-thumbnails";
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
import {
  addVectorMask as addEditorVectorMask,
  deleteVectorMask as deleteEditorVectorMask,
  getVectorMaskPlan,
  setVectorMask as setEditorVectorMask,
  type VectorMaskSource,
} from "./masks/vector-mask-commands";

export interface EditorMaskSlice {
  addMask(from: MaskSource, nodeId?: string | null): boolean | Promise<boolean>;
  addVectorMask(from: VectorMaskSource, nodeId?: string): boolean;
  applyMask(nodeId?: string | null): boolean | Promise<boolean>;
  canAddMask(from: MaskSource, nodeId?: string | null): boolean;
  canAddVectorMask(from: VectorMaskSource, nodeId?: string): boolean;
  deleteMask(nodeId?: string | null): boolean;
  deleteVectorMask(nodeId?: string | null): boolean;
  editMask(part: MaskPart, nodeId?: string | null): boolean;
  getClippingAction(nodeIds?: string[]): "create" | "release" | null;
  getLayerMaskState(nodeId: string): LayerMaskState | null;
  getLayerThumbnail(nodeId: string, part?: MaskPart): LayerThumbnail | null;
  getMaskPixels(nodeId: string): MaskPlane | null;
  getMaskTarget(): MaskTarget | null;
  getMaskView(): string | null;
  invertMask(nodeId?: string | null): boolean;
  moveMask(delta: { x: number; y: number }, nodeId?: string | null): boolean;
  setMask(patch: MaskSettingsPatch, nodeId?: string | null): boolean;
  setVectorMask(
    patch: MaskSettingsPatch & { invert?: boolean },
    nodeId?: string | null
  ): boolean;
  subscribeMaskPixels(listener: MaskPixelsListener): () => void;
  toggleClipping(nodeIds?: string[]): boolean;
  viewMask(nodeId: string | null): boolean;
}

export const editorMaskSlice: EditorMaskSlice & ThisType<Editor> = {
  addMask(from, nodeId) {
    return addEditorMask(
      this,
      from,
      nodeId === undefined ? this.activeLayerId : nodeId
    );
  },

  canAddMask(from, nodeId) {
    return canAddEditorMask(
      this,
      from,
      nodeId === undefined ? this.activeLayerId : nodeId
    );
  },

  deleteMask(nodeId) {
    return deleteEditorMask(
      this,
      nodeId === undefined ? this.activeLayerId : nodeId
    );
  },

  applyMask(nodeId) {
    return applyEditorMask(
      this,
      nodeId === undefined ? this.activeLayerId : nodeId
    );
  },

  setMask(patch, nodeId) {
    return setEditorMask(
      this,
      patch,
      nodeId === undefined ? this.activeLayerId : nodeId
    );
  },

  invertMask(nodeId) {
    return invertEditorMask(
      this,
      nodeId === undefined ? this.activeLayerId : nodeId
    );
  },

  addVectorMask(from, nodeId) {
    return addEditorVectorMask(this, from, nodeId);
  },

  canAddVectorMask(from, nodeId) {
    return getVectorMaskPlan(this, from, nodeId) !== null;
  },

  deleteVectorMask(nodeId) {
    return deleteEditorVectorMask(
      this,
      nodeId === undefined ? this.activeLayerId : nodeId
    );
  },

  setVectorMask(patch, nodeId) {
    return setEditorVectorMask(
      this,
      patch,
      nodeId === undefined ? this.activeLayerId : nodeId
    );
  },

  toggleClipping(nodeIds) {
    return toggleEditorClipping(this, nodeIds ?? this.selectedNodeIds);
  },

  getClippingAction(nodeIds) {
    return getEditorClippingAction(this, nodeIds ?? this.selectedNodeIds);
  },

  moveMask(delta, nodeId) {
    return moveEditorMask(
      this,
      delta,
      nodeId === undefined ? this.activeLayerId : nodeId
    );
  },

  editMask(part, nodeId) {
    return editEditorMask(
      this,
      part,
      nodeId === undefined ? this.activeLayerId : nodeId
    );
  },

  viewMask(nodeId) {
    return viewEditorMask(this, nodeId);
  },

  getMaskTarget() {
    return getEditorMaskTarget(this);
  },

  getMaskView() {
    return getEditorMaskView(this);
  },

  getMaskPixels(nodeId) {
    const node = this.getNode(nodeId);
    return this.maskSurfaces.get(
      nodeId,
      node && "mask" in node ? node.mask : null
    );
  },

  subscribeMaskPixels(listener) {
    return this.maskSurfaces.subscribe(listener);
  },

  getLayerMaskState(nodeId) {
    return getEditorLayerMaskState(this, nodeId);
  },

  getLayerThumbnail(nodeId, part = "content") {
    return getEditorLayerThumbnail(this, nodeId, part);
  },
};
