export type { EditorSelectionApi } from "./editor-selection-api";
export type { EditorSelectionColorsApi } from "./editor-selection-colors-api";
export type { EditorSelectionPreviewApi } from "./editor-selection-preview-api";
export type { EditorSelectionPropertiesApi } from "./editor-selection-properties-api";
export type { EditorSelectionTransformApi } from "./editor-selection-transform-api";
export { getPathEditingInspectorState } from "./inspection/path/path-edit-inspector";
export {
  getPropertyDescriptor,
  SHAPE_KIND_VALUES,
  WARP_KIND_VALUES,
} from "./inspection/property-descriptors";
export {
  getCachedSelectionPropertiesSnapshot,
  getNodePropertySupport,
  getSelectionProperties,
  getSelectionPropertiesKey,
  getSelectionPropertiesSnapshot,
  setSelectionColor,
  setSelectionProperty,
  setSelectionPropertyPerNode,
} from "./inspection/selection-properties";
export { isEditableCurveNode } from "./marquee-select";
export { getSelectionPreviewDelta } from "./queries/node-queries";
export { isSelected } from "./selection-actions";
export { getSelectionBounds } from "./selection-bounds";
export type { SnapGuide } from "./snapping/snap-match";
export type { FlipAxis } from "./transform/flip-selection";
export {
  getNodeLocalMatrix,
  getNodeLocalTransformBounds,
  invertMatrix,
  multiplyMatrix,
} from "./transform/node-transform-matrix";
