import type { Editor } from "../editor";
import {
  canFlip as canEditorFlip,
  type FlipAxis,
  flipSelection as flipEditorSelection,
} from "./transform/flip-selection";
import {
  beginMoveSelection as beginEditorMoveSelection,
  commitMoveSelection as commitEditorMoveSelection,
  moveSelectionBy as moveEditorSelectionBy,
  updateMoveSelection as updateEditorMoveSelection,
} from "./transform/move-selection";
import {
  beginResizeSelection as beginEditorResizeSelection,
  commitResizeSelection as commitEditorResizeSelection,
  resizeSelectionFromCorner as resizeEditorSelectionFromCorner,
  updateResizeSelection as updateEditorResizeSelection,
} from "./transform/resize-selection";
import {
  beginRotateSelection as beginEditorRotateSelection,
  commitRotateSelection as commitEditorRotateSelection,
  rotateSelectionBy as rotateEditorSelectionBy,
  updateRotateSelection as updateEditorRotateSelection,
} from "./transform/rotate-selection";
import {
  beginSelectionDrag as beginEditorSelectionDrag,
  endSelectionDrag as endEditorSelectionDrag,
  updateSelectionDrag as updateEditorSelectionDrag,
} from "./transform/selection-drag";
import {
  beginTextPathEdit as beginEditorTextPathEdit,
  updateTextPathEdit as updateEditorTextPathEdit,
} from "./transform/text-path-edit";
import type {
  MoveSelectionSession,
  ResizeSelectionSession,
  RotateSelectionSession,
  SelectionDragSession,
  TextPathEditSession,
} from "./transform/transform-session-types";

export interface EditorSelectionTransformApi {
  beginDrag(
    options?: Parameters<typeof beginEditorSelectionDrag>[1]
  ): SelectionDragSession | null;
  beginDragInteraction(): void;
  beginMove(
    options?: Parameters<typeof beginEditorMoveSelection>[1]
  ): MoveSelectionSession | null;
  beginResize(
    options: Parameters<typeof beginEditorResizeSelection>[1]
  ): ResizeSelectionSession | null;
  beginRotate(
    options?: Parameters<typeof beginEditorRotateSelection>[1]
  ): RotateSelectionSession | null;
  beginRotationInteraction(): void;
  beginTextPathEdit(
    options?: Parameters<typeof beginEditorTextPathEdit>[1]
  ): TextPathEditSession | null;
  beginTextPathPositioningInteraction(): void;
  canFlip(nodeIds?: string[]): boolean;
  commitMove(
    session: Parameters<typeof commitEditorMoveSelection>[1]
  ): string[];
  commitResize(
    session: Parameters<typeof commitEditorResizeSelection>[1]
  ): string[] | Promise<string[]>;
  commitRotate(
    session: Parameters<typeof commitEditorRotateSelection>[1]
  ): string[];
  endDrag(
    session: Parameters<typeof endEditorSelectionDrag>[1],
    options?: Parameters<typeof endEditorSelectionDrag>[2]
  ): boolean;
  endDragInteraction(): void;
  endRotationInteraction(): void;
  endTextPathPositioningInteraction(): void;
  flip(axis: FlipAxis, nodeIds?: string[]): string[];
  moveBy(options: Parameters<typeof moveEditorSelectionBy>[1]): string[];
  resizeFromCorner(
    options?: Parameters<typeof resizeEditorSelectionFromCorner>[1]
  ): string[] | Promise<string[]>;
  rotateBy(options: Parameters<typeof rotateEditorSelectionBy>[1]): string[];
  updateDrag(
    session: Parameters<typeof updateEditorSelectionDrag>[1],
    options?: Parameters<typeof updateEditorSelectionDrag>[2]
  ): string[];
  updateMove(
    session: Parameters<typeof updateEditorMoveSelection>[1],
    options?: Parameters<typeof updateEditorMoveSelection>[2]
  ): string[];
  updateResize(
    session: Parameters<typeof updateEditorResizeSelection>[1],
    options?: Parameters<typeof updateEditorResizeSelection>[2]
  ): string[];
  updateRotate(
    session: Parameters<typeof updateEditorRotateSelection>[1],
    options?: Parameters<typeof updateEditorRotateSelection>[2]
  ): string[];
  updateTextPathEdit(
    session: Parameters<typeof updateEditorTextPathEdit>[1],
    options?: Parameters<typeof updateEditorTextPathEdit>[2]
  ): string | null;
}

const RESET_TRANSIENT_INTERACTION = {
  hoveredNodeId: null,
  isHoveringSuppressed: false,
  isSelectionDragging: false,
  isSelectionRotating: false,
  isTextPathPositioning: false,
} as const;

export const createEditorSelectionTransformApi = (
  editor: Editor
): EditorSelectionTransformApi => ({
  moveBy(options) {
    return moveEditorSelectionBy(editor, options);
  },

  resizeFromCorner(options) {
    return resizeEditorSelectionFromCorner(editor, options);
  },

  rotateBy(options) {
    return rotateEditorSelectionBy(editor, options);
  },

  flip(axis, nodeIds) {
    return flipEditorSelection(editor, axis, nodeIds);
  },

  canFlip(nodeIds) {
    return canEditorFlip(editor, nodeIds);
  },

  beginResize(options) {
    return beginEditorResizeSelection(editor, options);
  },

  updateResize(session, options) {
    return updateEditorResizeSelection(editor, session, options);
  },

  commitResize(session) {
    return commitEditorResizeSelection(editor, session);
  },

  beginMove(options) {
    return beginEditorMoveSelection(editor, options);
  },

  updateMove(session, options) {
    return updateEditorMoveSelection(editor, session, options);
  },

  commitMove(session) {
    return commitEditorMoveSelection(editor, session);
  },

  beginDrag(options) {
    return beginEditorSelectionDrag(editor, options);
  },

  updateDrag(session, options) {
    return updateEditorSelectionDrag(editor, session, options);
  },

  endDrag(session, options) {
    return endEditorSelectionDrag(editor, session, options);
  },

  beginRotate(options) {
    return beginEditorRotateSelection(editor, options);
  },

  updateRotate(session, options) {
    return updateEditorRotateSelection(editor, session, options);
  },

  commitRotate(session) {
    return commitEditorRotateSelection(editor, session);
  },

  beginTextPathEdit(options) {
    return beginEditorTextPathEdit(editor, options);
  },

  updateTextPathEdit(session, options) {
    return updateEditorTextPathEdit(editor, session, options);
  },

  beginDragInteraction() {
    editor.getState().applyInteractionState({
      ...RESET_TRANSIENT_INTERACTION,
      isHoveringSuppressed: true,
      isSelectionDragging: true,
    });
  },

  endDragInteraction() {
    editor.getState().applyInteractionState({ ...RESET_TRANSIENT_INTERACTION });
  },

  beginRotationInteraction() {
    editor.getState().applyInteractionState({
      ...RESET_TRANSIENT_INTERACTION,
      isHoveringSuppressed: true,
      isSelectionRotating: true,
    });
  },

  endRotationInteraction() {
    editor.getState().applyInteractionState({ ...RESET_TRANSIENT_INTERACTION });
  },

  beginTextPathPositioningInteraction() {
    editor.getState().applyInteractionState({
      ...RESET_TRANSIENT_INTERACTION,
      isHoveringSuppressed: true,
      isTextPathPositioning: true,
    });
  },

  endTextPathPositioningInteraction() {
    editor.getState().applyInteractionState({ ...RESET_TRANSIENT_INTERACTION });
  },
});
