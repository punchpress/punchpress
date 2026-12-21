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

type DesktopAction =
  | "in"
  | "out"
  | "all"
  | "selection"
  | "frame"
  | "actual"
  | "new-layer"
  | "artboard"
  | "duplicate"
  | "via-cut"
  | "group"
  | "ungroup"
  | "front"
  | "back"
  | "visibility"
  | "lock"
  | "convert"
  | "clear-layers"
  | "mask-reveal"
  | "mask-hide"
  | "mask-selection"
  | "mask-transparency"
  | "mask-apply"
  | "mask-enable"
  | "mask-link"
  | "mask-invert"
  | "mask-delete"
  | "vector-reveal"
  | "vector-hide"
  | "vector-path"
  | "vector-delete"
  | "merge"
  | "merge-visible"
  | "stamp-visible"
  | "copy-merged"
  | "rasterize"
  | "alpha-lock"
  | "swap"
  | "reset"
  | "edit-text"
  | "reset-tracking"
  | "resolved";

interface MenuActionState {
  enabled: boolean;
  checked?: boolean;
  label?: string;
}

export interface DesktopAppMenuState {
  editor: DesktopEditorMenuState | null;
  workspace: {
    layers: boolean;
    inspector: boolean;
    navigator: boolean;
    assets: boolean;
    closable: boolean;
    tabs: { id: string; title: string; active: boolean }[];
    tools: {
      key: string;
      label: string;
      shortcut: string;
      isActive: boolean;
    }[][];
    targets: { id: string; label: string }[];
  };
}
type Choice = "blend" | "color" | "warp" | "size";

export interface DesktopEditorMenuState {
  choices: Record<Choice, { label: string; checked: boolean; value: string }[]>;
  actions: Record<DesktopAction, MenuActionState>;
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
  | { type: "choice"; key: Choice; value: string }
  | { type: "action"; action: DesktopAction }
  | { type: "panel"; action: "layers" | "inspector" | "navigator" }
  | { type: "tool" | "tab" | "send-to"; id: string }
  | {
      type: "workspace";
      action:
        | "close"
        | "next"
        | "previous"
        | "commands"
        | "assets"
        | "settings"
        | "shortcuts"
        | "diagnostics"
        | "destinations";
    }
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
        | "toggle-clipping";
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
