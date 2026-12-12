import { duplicateForDrag } from "../../document/node-actions";
import { measurePerf } from "../../document/perf/perf-hooks";
import { PERF_SPANS } from "../../document/perf/perf-labels";
import type { Editor } from "../../editor";
import { finishEditingIfNeeded } from "../../tools/editing/editing-actions";
import { reparentAcrossArtboardEdges } from "./artboard-reparent";
import {
  beginMoveSelection,
  commitMoveSelection,
  updateMoveSelection,
} from "./move-selection";
import type {
  SelectionDragOptions,
  SelectionDragSession,
} from "./transform-session-types";

const hasAbsoluteMoveInput = ({
  dragEvents = undefined,
  left = undefined,
  offset = undefined,
  top = undefined,
}: SelectionDragOptions = {}) => {
  return Boolean(
    offset ||
    (dragEvents && dragEvents.length > 0) ||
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
  editor: Editor,
  {
    duplicate = false,
    nodeId = undefined,
    nodeIds = undefined,
  }: {
    duplicate?: boolean;
    nodeId?: string;
    nodeIds?: readonly string[];
  } = {}
): SelectionDragSession | null => {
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
  editor: Editor,
  session: SelectionDragSession | null | undefined,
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
  editor: Editor,
  session: SelectionDragSession | null | undefined,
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
