import type { Editor } from "../../editor";
import type { PenHoverIntent, PenHoverState } from "../pen/pen-tool-types";
import type { VectorCursorCompanion } from "./types";

const PEN_HOVER_LABELS = {
  add: "Add Point",
  close: "Close Path",
  continue: "Continue Path",
  "convert-to-corner": "Convert to Corner Point",
  "convert-to-smooth": "Convert to Smooth Point",
  delete: "Delete Point",
} as const;

const PEN_HOVER_CURSOR_MODES = {
  add: "add",
  close: "default",
  continue: "default",
  "convert-to-corner": "default",
  "convert-to-smooth": "default",
  delete: "minus",
} as const;

export interface VectorPenHoverCursorState {
  activeTool: string;
  pathEditingNodeId: string | null;
  penDirectSelectionModifierPressed: boolean;
  spacePressed: boolean;
}

export const getPenHoverIntentLabel = (intent: PenHoverIntent) => {
  return PEN_HOVER_LABELS[intent];
};

export const getPenHoverCursorMode = (intent: PenHoverIntent) => {
  return PEN_HOVER_CURSOR_MODES[intent];
};

export const resolveVectorPenHoverAction = (hover: PenHoverState | null) => {
  if (!hover) {
    return null;
  }

  return {
    cursorMode: getPenHoverCursorMode(hover.intent),
    intent: hover.intent,
    label: getPenHoverIntentLabel(hover.intent),
  };
};

export const getVectorPenHoverCursorCompanion = (
  editor: Editor,
  state: VectorPenHoverCursorState
): VectorCursorCompanion | null => {
  if (
    state.activeTool !== "pen" ||
    state.penDirectSelectionModifierPressed ||
    state.spacePressed
  ) {
    return null;
  }

  const hover = editor.tools.getPenHoverState();
  const action = resolveVectorPenHoverAction(hover);

  if (!(hover && action && state.pathEditingNodeId === hover.nodeId)) {
    return null;
  }

  const editablePathSession = editor.nodes.getEditablePathSession(hover.nodeId);

  if (editablePathSession?.backend !== "vector-path") {
    return null;
  }

  return {
    kind: "label",
    offsetX: 28,
    offsetY: -28,
    text: action.label,
  };
};
