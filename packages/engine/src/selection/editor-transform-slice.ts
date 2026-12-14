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

export interface EditorTransformSlice {
  beginMoveSelection(
    options?: Parameters<typeof beginEditorMoveSelection>[1]
  ): MoveSelectionSession | null;
  beginResizeSelection(
    options: Parameters<typeof beginEditorResizeSelection>[1]
  ): ResizeSelectionSession | null;
  beginRotateSelection(
    options?: Parameters<typeof beginEditorRotateSelection>[1]
  ): RotateSelectionSession | null;
  beginSelectionDrag(
    options?: Parameters<typeof beginEditorSelectionDrag>[1]
  ): SelectionDragSession | null;
  beginSelectionDragInteraction(): void;
  beginSelectionRotationInteraction(): void;
  beginTextPathEdit(
    options?: Parameters<typeof beginEditorTextPathEdit>[1]
  ): TextPathEditSession | null;
  beginTextPathPositioningInteraction(): void;
  canFlip(nodeIds?: string[]): boolean;
  commitMoveSelection(
    session: Parameters<typeof commitEditorMoveSelection>[1]
  ): string[];
  commitResizeSelection(
    session: Parameters<typeof commitEditorResizeSelection>[1]
  ): string[] | Promise<string[]>;
  commitRotateSelection(
    session: Parameters<typeof commitEditorRotateSelection>[1]
  ): string[];
  endSelectionDrag(
    session: Parameters<typeof endEditorSelectionDrag>[1],
    options?: Parameters<typeof endEditorSelectionDrag>[2]
  ): boolean;
  endSelectionDragInteraction(): void;
  endSelectionRotationInteraction(): void;
  endTextPathPositioningInteraction(): void;
  flip(axis: FlipAxis, nodeIds?: string[]): string[];
  moveSelectionBy(
    options: Parameters<typeof moveEditorSelectionBy>[1]
  ): string[];
  resizeSelectionFromCorner(
    options?: Parameters<typeof resizeEditorSelectionFromCorner>[1]
  ): string[] | Promise<string[]>;
  rotateSelectionBy(
    options: Parameters<typeof rotateEditorSelectionBy>[1]
  ): string[];
  updateMoveSelection(
    session: Parameters<typeof updateEditorMoveSelection>[1],
    options?: Parameters<typeof updateEditorMoveSelection>[2]
  ): string[];
  updateResizeSelection(
    session: Parameters<typeof updateEditorResizeSelection>[1],
    options?: Parameters<typeof updateEditorResizeSelection>[2]
  ): string[];
  updateRotateSelection(
    session: Parameters<typeof updateEditorRotateSelection>[1],
    options?: Parameters<typeof updateEditorRotateSelection>[2]
  ): string[];
  updateSelectionDrag(
    session: Parameters<typeof updateEditorSelectionDrag>[1],
    options?: Parameters<typeof updateEditorSelectionDrag>[2]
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

export const editorTransformSlice: EditorTransformSlice & ThisType<Editor> = {
  moveSelectionBy(options) {
    return moveEditorSelectionBy(this, options);
  },

  resizeSelectionFromCorner(options) {
    return resizeEditorSelectionFromCorner(this, options);
  },

  rotateSelectionBy(options) {
    return rotateEditorSelectionBy(this, options);
  },

  flip(axis, nodeIds) {
    return flipEditorSelection(this, axis, nodeIds);
  },

  canFlip(nodeIds) {
    return canEditorFlip(this, nodeIds);
  },

  beginResizeSelection(options) {
    return beginEditorResizeSelection(this, options);
  },

  updateResizeSelection(session, options) {
    return updateEditorResizeSelection(this, session, options);
  },

  commitResizeSelection(session) {
    return commitEditorResizeSelection(this, session);
  },

  beginMoveSelection(options) {
    return beginEditorMoveSelection(this, options);
  },

  updateMoveSelection(session, options) {
    return updateEditorMoveSelection(this, session, options);
  },

  commitMoveSelection(session) {
    return commitEditorMoveSelection(this, session);
  },

  beginSelectionDrag(options) {
    return beginEditorSelectionDrag(this, options);
  },

  updateSelectionDrag(session, options) {
    return updateEditorSelectionDrag(this, session, options);
  },

  endSelectionDrag(session, options) {
    return endEditorSelectionDrag(this, session, options);
  },

  beginRotateSelection(options) {
    return beginEditorRotateSelection(this, options);
  },

  updateRotateSelection(session, options) {
    return updateEditorRotateSelection(this, session, options);
  },

  commitRotateSelection(session) {
    return commitEditorRotateSelection(this, session);
  },

  beginTextPathEdit(options) {
    return beginEditorTextPathEdit(this, options);
  },

  updateTextPathEdit(session, options) {
    return updateEditorTextPathEdit(this, session, options);
  },

  beginSelectionDragInteraction() {
    this.getState().applyInteractionState({
      ...RESET_TRANSIENT_INTERACTION,
      isHoveringSuppressed: true,
      isSelectionDragging: true,
    });
  },

  endSelectionDragInteraction() {
    this.getState().applyInteractionState({ ...RESET_TRANSIENT_INTERACTION });
  },

  beginSelectionRotationInteraction() {
    this.getState().applyInteractionState({
      ...RESET_TRANSIENT_INTERACTION,
      isHoveringSuppressed: true,
      isSelectionRotating: true,
    });
  },

  endSelectionRotationInteraction() {
    this.getState().applyInteractionState({ ...RESET_TRANSIENT_INTERACTION });
  },

  beginTextPathPositioningInteraction() {
    this.getState().applyInteractionState({
      ...RESET_TRANSIENT_INTERACTION,
      isHoveringSuppressed: true,
      isTextPathPositioning: true,
    });
  },

  endTextPathPositioningInteraction() {
    this.getState().applyInteractionState({ ...RESET_TRANSIENT_INTERACTION });
  },
};
