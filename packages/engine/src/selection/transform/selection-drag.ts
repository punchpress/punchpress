import type { Editor } from "../../editor";
import { measurePerf } from "../../perf-hooks";
import { PERF_SPANS } from "../../perf-labels";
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
    editor.tools.textEditing.finishIfNeeded();

    const historyMark = editor.history.mark(
      duplicate ? "duplicate selection" : "move selection"
    );

    if (!historyMark) {
      return null;
    }

    const initialSelectedNodeIds = [...editor.selection.ids];

    if (duplicate) {
      editor.nodes.duplicateForDrag(nodeId);
    }

    const moveSession = beginMoveSelection(
      editor,
      duplicate ? undefined : { nodeId, nodeIds }
    );

    if (!moveSession) {
      editor.history.revertToMark(historyMark);
      return null;
    }

    editor.selection.setHoveringSuppressed(true);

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
        editor.selection.transform.beginDragInteraction();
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

    editor.selection.setSnapGuides([]);

    if (options.cancel || !session.changed) {
      editor.selection.preview.setDrag(null);

      if (session.isActive) {
        editor.selection.transform.endDragInteraction();
      } else {
        editor.selection.setHoveringSuppressed(false);
      }

      const didRevert = editor.history.revertToMark(session.historyMark);
      editor.getState().selectNodes(session.initialSelectedNodeIds);
      return didRevert;
    }

    commitMoveSelection(editor, session.moveSession);
    reparentAcrossArtboardEdges(editor, session.moveSession.previewNodeIds);

    if (session.isActive) {
      editor.selection.transform.endDragInteraction();
    } else {
      editor.selection.setHoveringSuppressed(false);
    }

    return editor.history.commit(session.historyMark);
  });
};
