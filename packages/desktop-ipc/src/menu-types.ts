export type DesktopDocumentCommand =
  | "export"
  | "import-svg"
  | "new"
  | "open"
  | "open-folder"
  | "save"
  | "save-as"
  | "save-folder";

export type DesktopSelectionKind = "group" | "multi" | "none" | "single";

export type DesktopSelectedNodeType = "group" | "shape" | "text" | "vector";

export type DesktopVectorFillRule = "evenodd" | "nonzero";

export type DesktopVectorCompoundOperation =
  | "exclude"
  | "intersect"
  | "subtract"
  | "unite";

export type DesktopVectorStrokeLineCap = "butt" | "round" | "square";

export type DesktopVectorStrokeLineJoin = "bevel" | "miter" | "round";

export type DesktopPixelSelectionCommand =
  | "edit.transform"
  | "image.brightness"
  | "image.hue"
  | "image.levels"
  | "edit.fill"
  | "image.crop"
  | "select.all"
  | "select.color-range"
  | "select.deselect"
  | "select.inverse"
  | "select.load"
  | "select.modify.border"
  | "select.modify.contract"
  | "select.modify.expand"
  | "select.modify.feather"
  | "select.modify.smooth"
  | "select.quick-mask"
  | "select.reselect"
  | "select.save"
  | "select.subject"
  | "select.transform";

export interface DesktopMenuChoiceState<Value extends string> {
  enabled: boolean;
  isMixed: boolean;
  value: Value | null;
}

export interface DesktopVectorStyleMenuState {
  fillRule: DesktopMenuChoiceState<DesktopVectorFillRule> | null;
  strokeLineCap: DesktopMenuChoiceState<DesktopVectorStrokeLineCap> | null;
  strokeLineJoin: DesktopMenuChoiceState<DesktopVectorStrokeLineJoin> | null;
}

export interface DesktopAppMenuState {
  canDelete: boolean;
  canFlip: boolean;
  canJoinCurves: boolean;
  canMakeCompoundPath: boolean;
  canMergeCurves: boolean;
  canReleaseCompoundPath: boolean;
  canSeparateCurves: boolean;
  clippingAction: "create" | "release" | null;
  compoundOperation: DesktopMenuChoiceState<DesktopVectorCompoundOperation> | null;
  pixelSelectionCommands: Record<DesktopPixelSelectionCommand, boolean>;
  selectedNodeType: DesktopSelectedNodeType | null;
  selectionKind: DesktopSelectionKind;
  snappingEnabled: boolean;
  vectorStyle: DesktopVectorStyleMenuState | null;
}

export type DesktopEditorCommand =
  | { action: "redo" | "undo"; type: "history" }
  | { action: "select-all"; type: "edit" }
  | { action: "toggle-snapping"; type: "view" }
  | { command: DesktopPixelSelectionCommand; type: "pixel-selection" }
  | {
      type: "vector-compound-operation";
      value: DesktopVectorCompoundOperation;
    }
  | {
      action:
        | "delete-selected"
        | "flip-horizontal"
        | "flip-vertical"
        | "join-curves"
        | "make-compound-path"
        | "merge-curves"
        | "release-compound-path"
        | "separate-curves"
        | "toggle-clipping"
        | "merge"
        | "merge-visible"
        | "stamp-visible"
        | "copy-merged"
        | "rasterize"
        | "alpha-lock";
      type: "selection";
    }
  | {
      propertyId: "fillRule";
      type: "selection-property";
      value: DesktopVectorFillRule;
    }
  | {
      propertyId: "strokeLineCap";
      type: "selection-property";
      value: DesktopVectorStrokeLineCap;
    }
  | {
      propertyId: "strokeLineJoin";
      type: "selection-property";
      value: DesktopVectorStrokeLineJoin;
    };
