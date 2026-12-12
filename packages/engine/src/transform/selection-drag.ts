import { duplicateForDrag } from "../document/node-actions";
import { finishEditingIfNeeded } from "../editing/editing-actions";
import { measurePerf } from "../perf/perf-hooks";
import { PERF_SPANS } from "../perf/perf-labels";
import { reparentAcrossArtboardEdges } from "./artboard-reparent";
import {
  beginMoveSelection,
  commitMoveSelection,
  updateMoveSelection,
} from "./move-selection";

type SelectionDragOptions = {
  cancel?: boolean;
  delta?: { x: number; y: number };
  dragEvents?: any;
  left?: number;
  lockAxis?: boolean;
  offset?: { x: number; y: number };
  snap?: boolean;
  top?: number;
};

const hasAbsoluteMoveInput = ({
  dragEvents = undefined,
  left = undefined,
  offset = undefined,
  top = undefined,
}: SelectionDragOptions = {}) => {
  return Boolean(
    offset ||
    dragEvents?.length > 0 ||
    (Number.isFinite(left) && Number.isFinite(top))
  );
};

const hasVisibleMoveInput = ({
  delta = undefined,
  dragEvents = undefined,
  left = undefined,
  offset = undefined,
  top = undefined,
}: SelectionDragOptions = {}) => {
  if (delta) {
    return Boolean(delta.x || delta.y);
  }

  if (offset) {
    return Boolean(offset.x || offset.y);
  }

  return hasAbsoluteMoveInput({ dragEvents, left, top });
};

export const beginSelectionDrag = (
  editor,
  { duplicate = false, nodeId = undefined, nodeIds = undefined } = {}
) => {
  return measurePerf(PERF_SPANS.transformDragBegin, () => {
    finishEditingIfNeeded(editor);

    const historyMark = editor.markHistoryStep(
      duplicate ? "duplicate selection" : "move selection"
    );

    if (!historyMark) {
      return null;
    }

    const initialSelectedNodeIds = [...editor.selectedNodeIds];

    if (duplicate) {
      duplicateForDrag(editor, nodeId);
    }

    const moveSession = beginMoveSelection(
      editor,
      duplicate ? undefined : { nodeId, nodeIds }
    );

    if (!moveSession) {
      editor.revertToMark(historyMark);
      return null;
    }

    editor.setHoveringSuppressed(true);

    return {
      changed: duplicate,
      historyMark,
      initialSelectedNodeIds,
      moveSession,
    };
  });
};

export const updateSelectionDrag = (
  editor,
  session,
  options: SelectionDragOptions = {}
) => {
  return measurePerf(PERF_SPANS.transformDragUpdate, () => {
    if (!session) {
      return [];
    }

    let movedNodeIds: string[] = [];

    if (options.delta || hasAbsoluteMoveInput(options)) {
      movedNodeIds = updateMoveSelection(editor, session.moveSession, options);
    }

    if (movedNodeIds.length > 0 && hasVisibleMoveInput(options)) {
      session.changed = true;

      if (!session.isActive) {
        editor.beginSelectionDragInteraction();
        session.isActive = true;
      }
    }

    return movedNodeIds;
  });
};

export const endSelectionDrag = (
  editor,
  session,
  options: SelectionDragOptions = {}
) => {
  return measurePerf(PERF_SPANS.transformDragEnd, () => {
    if (!session) {
      return false;
    }

    if (options.delta || hasAbsoluteMoveInput(options)) {
      updateSelectionDrag(editor, session, options);
    }

    editor.setSnapGuides([]);

    if (options.cancel || !session.changed) {
      editor.setSelectionDragPreview(null);

      if (session.isActive) {
        editor.endSelectionDragInteraction();
      } else {
        editor.setHoveringSuppressed(false);
      }

      const didRevert = editor.revertToMark(session.historyMark);
      editor.setSelectedNodes(session.initialSelectedNodeIds);
      return didRevert;
    }

    commitMoveSelection(editor, session.moveSession);
    reparentAcrossArtboardEdges(editor, session.moveSession.previewNodeIds);

    if (session.isActive) {
      editor.endSelectionDragInteraction();
    } else {
      editor.setHoveringSuppressed(false);
    }

    return editor.commitHistoryStep(session.historyMark);
  });
};
