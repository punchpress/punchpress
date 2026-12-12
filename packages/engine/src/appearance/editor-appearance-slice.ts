import type { Editor } from "../editor";
import {
  type AppearanceList,
  type AppearanceSlot,
  addFill as addEditorFill,
  addStroke as addEditorStroke,
  getAppearanceGradientAngle as getEditorAppearanceGradientAngle,
  moveAppearanceLayer as moveEditorAppearanceLayer,
  removeAppearanceLayer as removeEditorAppearanceLayer,
  setAppearance as setEditorAppearance,
  setGradientAngle as setEditorGradientAngle,
  setPaintKind as setEditorPaintKind,
  updateAppearanceLayer as updateEditorAppearanceLayer,
} from "./appearance-commands";
import {
  canAlignStrokes as canEditorAlignStrokes,
  getAppearanceLayer as getEditorAppearanceLayer,
  getAppearanceLayerIds as getEditorAppearanceLayerIds,
  getPrimaryStrokeStyle as getEditorPrimaryStrokeStyle,
  getSelectionAppearance as getEditorSelectionAppearance,
  type PrimaryStrokeStyle,
  type SelectionAppearance,
} from "./appearance-inspection";
import type { LayerPatch } from "./appearance-layer-patch";
import type { Appearance, FillLayer, StrokeLayer } from "./appearance-types";
import {
  addEffect as addEditorEffect,
  moveEffect as moveEditorEffect,
  removeEffect as removeEditorEffect,
  setEffects as setEditorEffects,
  updateEffect as updateEditorEffect,
} from "./effects/effect-commands";
import {
  getEffect as getEditorEffect,
  getEffectIds as getEditorEffectIds,
  getSelectionEffects as getEditorSelectionEffects,
  type SelectionEffects,
} from "./effects/effect-inspection";
import type { DropShadow, Effect } from "./effects/effect-model";

type EffectPatch = Partial<
  Pick<DropShadow, "blur" | "enabled" | "opacity" | "x" | "y">
> & {
  color?: string;
};

export interface EditorAppearanceSlice {
  addEffect(kind?: Effect["kind"], nodeIds?: string[]): boolean;
  addFill(nodeIds?: string[]): boolean;
  addStroke(nodeIds?: string[]): boolean;
  canAlignStrokes(nodeIds?: string[]): boolean;
  getAppearanceLayer(
    list: AppearanceList,
    layerId: string,
    nodeIds?: string[]
  ): { layer: FillLayer | StrokeLayer; slot: AppearanceSlot } | null;
  getAppearanceLayerIds(list: AppearanceList, nodeIds?: string[]): string[];
  getEffect(
    effectId: string,
    nodeIds?: string[]
  ): { effect: Effect; index: number } | null;
  getEffectIds(nodeIds?: string[]): string[];
  getGradientAngle(slot: AppearanceSlot, nodeIds?: string[]): number | null;
  getPrimaryStrokeStyle(nodeIds?: string[]): PrimaryStrokeStyle | null;
  getSelectionAppearance(nodeIds?: string[]): SelectionAppearance | null;
  getSelectionEffects(nodeIds?: string[]): SelectionEffects;
  moveAppearanceLayer(
    slot: AppearanceSlot,
    toIndex: number,
    nodeIds?: string[]
  ): boolean;
  moveEffect(index: number, toIndex: number, nodeIds?: string[]): boolean;
  removeAppearanceLayer(slot: AppearanceSlot, nodeIds?: string[]): boolean;
  removeEffect(index: number, nodeIds?: string[]): boolean;
  setAppearance(appearance: Appearance, nodeIds?: string[]): boolean;
  setEffects(effects: readonly Effect[], nodeIds?: string[]): boolean;
  setGradientAngle(
    slot: AppearanceSlot,
    angle: number,
    nodeIds?: string[]
  ): boolean;
  setPaintKind(
    slot: AppearanceSlot,
    kind: "solid" | "linear-gradient",
    nodeIds?: string[]
  ): boolean;
  updateAppearanceLayer(
    slot: AppearanceSlot,
    patch: LayerPatch,
    nodeIds?: string[]
  ): boolean;
  updateEffect(index: number, patch: EffectPatch, nodeIds?: string[]): boolean;
}

export const editorAppearanceSlice: EditorAppearanceSlice & ThisType<Editor> = {
  addFill(nodeIds) {
    return addEditorFill(this, nodeIds ?? this.selectedNodeIds);
  },

  addStroke(nodeIds) {
    return addEditorStroke(this, nodeIds ?? this.selectedNodeIds);
  },

  updateAppearanceLayer(slot, patch, nodeIds) {
    return updateEditorAppearanceLayer(
      this,
      slot,
      patch,
      nodeIds ?? this.selectedNodeIds
    );
  },

  removeAppearanceLayer(slot, nodeIds) {
    return removeEditorAppearanceLayer(
      this,
      slot,
      nodeIds ?? this.selectedNodeIds
    );
  },

  moveAppearanceLayer(slot, toIndex, nodeIds) {
    return moveEditorAppearanceLayer(
      this,
      slot,
      toIndex,
      nodeIds ?? this.selectedNodeIds
    );
  },

  getPrimaryStrokeStyle(nodeIds) {
    return getEditorPrimaryStrokeStyle(this, nodeIds ?? this.selectedNodeIds);
  },

  setPaintKind(slot, kind, nodeIds) {
    return setEditorPaintKind(
      this,
      slot,
      kind,
      nodeIds ?? this.selectedNodeIds
    );
  },

  setGradientAngle(slot, angle, nodeIds) {
    return setEditorGradientAngle(
      this,
      slot,
      angle,
      nodeIds ?? this.selectedNodeIds
    );
  },

  getGradientAngle(slot, nodeIds) {
    return getEditorAppearanceGradientAngle(
      this,
      slot,
      nodeIds ?? this.selectedNodeIds
    );
  },

  canAlignStrokes(nodeIds) {
    return canEditorAlignStrokes(this, nodeIds ?? this.selectedNodeIds);
  },

  getSelectionAppearance(nodeIds) {
    return getEditorSelectionAppearance(this, nodeIds ?? this.selectedNodeIds);
  },

  getAppearanceLayerIds(list, nodeIds) {
    return getEditorAppearanceLayerIds(
      this,
      list,
      nodeIds ?? this.selectedNodeIds
    );
  },

  getAppearanceLayer(list, layerId, nodeIds) {
    return getEditorAppearanceLayer(
      this,
      list,
      layerId,
      nodeIds ?? this.selectedNodeIds
    );
  },

  setAppearance(appearance, nodeIds) {
    return setEditorAppearance(
      this,
      appearance,
      nodeIds ?? this.selectedNodeIds
    );
  },

  addEffect(kind = "drop-shadow", nodeIds) {
    return addEditorEffect(this, kind, nodeIds ?? this.selectedNodeIds);
  },

  updateEffect(index, patch, nodeIds) {
    return updateEditorEffect(
      this,
      index,
      patch,
      nodeIds ?? this.selectedNodeIds
    );
  },

  removeEffect(index, nodeIds) {
    return removeEditorEffect(this, index, nodeIds ?? this.selectedNodeIds);
  },

  moveEffect(index, toIndex, nodeIds) {
    return moveEditorEffect(
      this,
      index,
      toIndex,
      nodeIds ?? this.selectedNodeIds
    );
  },

  setEffects(effects, nodeIds) {
    return setEditorEffects(this, effects, nodeIds ?? this.selectedNodeIds);
  },

  getSelectionEffects(nodeIds) {
    return getEditorSelectionEffects(this, nodeIds ?? this.selectedNodeIds);
  },

  getEffectIds(nodeIds) {
    return getEditorEffectIds(this, nodeIds ?? this.selectedNodeIds);
  },

  getEffect(effectId, nodeIds) {
    return getEditorEffect(this, effectId, nodeIds ?? this.selectedNodeIds);
  },
};
