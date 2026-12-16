export {
  type AppearanceList,
  type AppearanceSlot,
  getAppearanceTargetNodeIds,
} from "./appearance-commands";
export {
  buildAppearanceElements,
  type SvgElement,
} from "./appearance-elements";
export {
  areAppearancesEqual,
  createSolidAppearance,
  scaleAppearanceStrokes,
} from "./appearance-layers";
export { resolveDrawPaint } from "./appearance-paint-servers";
export {
  buildAppearanceObjects,
  canAlignPaths,
  getAppearanceDraws,
  getAppearancePasses,
  getPrimaryPaint,
} from "./appearance-render-plan";
export { createPaintIdAllocator, serializeSvgElements } from "./appearance-svg";
export type {
  Appearance,
  AppearanceDraw,
  AppearanceObject,
  AppearancePass,
  AppearancePath,
  FillLayer,
  Paint,
  StrokeLayer,
} from "./appearance-types";
export type { EditorAppearanceApi } from "./editor-appearance-api";
export type {
  EditorAppearanceEffectsApi,
  EffectSamplePresentation,
} from "./editor-appearance-effects-api";
export type { EditorAppearanceMasksApi } from "./editor-appearance-masks-api";
export { canExtrude } from "./effects/effect-commands";
export {
  buildEffectFilter,
  type EffectPresentation,
  getEffectPresentation,
  getEffectRegion,
} from "./effects/effect-filter";
export { getLeafEffectInk } from "./effects/effect-ink";
export type { SelectionEffects } from "./effects/effect-inspection";
export {
  canOwnEffects,
  type DropShadow,
  type Effect,
  getNodeEffects,
} from "./effects/effect-model";
export { getLeafEffectPresentation } from "./effects/effect-owner";
export {
  appendEffectRecipe,
  EFFECT_RECIPES,
  type EffectRecipe,
} from "./effects/effect-recipes";
export {
  getBakedEffectContainers,
  getScaledEffectsUpdate,
  rotateEffects,
  scaleEffects,
} from "./effects/effect-transform";
export { withoutVectorChildEffects } from "./effects/vector-child-effects";
export { withoutOrphanClipFlags } from "./masks/clipping";
export type { SelectionCoverage } from "./masks/layer-mask-commands";
export { isMaskVisibleAt } from "./masks/mask-coverage";
export { wrapMaskElements } from "./masks/mask-elements";
export {
  getMovableMask,
  type MovableMask,
  placeMovedMask,
} from "./masks/mask-move";
export {
  getMaskPlan,
  getPaintUnits,
  type MaskPlan,
  type Matrix,
  type PixelMaskPlan,
  type VectorMaskPlan,
} from "./masks/mask-plan";
export {
  createMaskPlane,
  cropPlane,
  getTransformedRect,
  type MaskPlane,
  resampleGrid,
} from "./masks/mask-plane";
export { decodePngDataUrl, getAlphaChannel } from "./masks/mask-png";
export {
  carryMasks,
  flipAbout,
  getContentScale,
  offsetCopiedMasks,
  rotateAbout,
  scaleAbout,
  scaleMask,
  scaleResizedMasks,
  shiftMask,
  translation,
} from "./masks/mask-rebase";
export {
  getContentGeometry,
  getContentMatrix,
  getContentRegion,
  getDocumentToMask,
  getMaskAllocationBounds,
  getMaskMatrix,
} from "./masks/mask-space";
export { translateFrameChild } from "./masks/translate-frame-child";
export { type MaskSurfaces, withOutputMask } from "./masks/mask-surfaces";
export {
  getMaskableNode,
  type MaskableNode,
  type MaskPart,
  type MaskTarget,
  reconcileMaskSession,
} from "./masks/mask-target";
export { getVectorMaskPathData } from "./masks/vector-mask";
export { getNodeAppearance } from "./node-appearance";
export {
  convertPaint,
  getGradientAngle,
  insertGradientStop,
  removeGradientStop,
  rotateGradientTo,
  sampleGradient,
} from "./paint";
export {
  getPaintExtent,
  getPaintHitStyle,
  getPaintSignature,
  getVisiblePaintExtent,
  type PaintExtent,
} from "./paint-extent";
export {
  FILL_RULE_VALUES,
  fillRuleStyleDescriptor,
} from "./styles/style-descriptors";
