import type { VectorContourDocument } from "@punchpress/punch-schema";
import { measurePerf } from "../../document/perf/perf-hooks";
import { PERF_SPANS } from "../../document/perf/perf-labels";
import type { Editor } from "../../editor";

export interface PathEditingPreviewState {
  contours: VectorContourDocument[];
  nodeId: string;
  options: Record<string, unknown> | null;
}

export const getPathEditingPreview = (
  editor: Editor,
  nodeId: string | null = editor.pathEditingNodeId
): PathEditingPreviewState | null => {
  if (!(
    nodeId &&
    editor.pathEditingPreviewState?.nodeId === nodeId &&
    editor.pathEditingNodeId === nodeId
  )) {
    return null;
  }

  return editor.pathEditingPreviewState;
};

export const getPathEditingPreviewContours = (
  editor: Editor,
  nodeId: string | null = editor.pathEditingNodeId
) => {
  return getPathEditingPreview(editor, nodeId)?.contours || null;
};

export const setPathEditingPreview = (
  editor: Editor,
  nodeId: string | null | undefined,
  contours: VectorContourDocument[] | null | undefined,
  options?: Record<string, unknown> | null
) => {
  if (!(nodeId && contours && editor.pathEditingNodeId === nodeId)) {
    return false;
  }

  measurePerf(PERF_SPANS.pathEditPreviewSet, () => {
    editor.pathEditingPreviewState = {
      contours,
      nodeId,
      options: options || null,
    };
    editor.notifyPathEditingPreviewChanged();
  });

  return true;
};

export const clearPathEditingPreview = (
  editor: Editor,
  nodeId: string | null = editor.pathEditingNodeId
) => {
  if (
    !editor.pathEditingPreviewState ||
    (nodeId && editor.pathEditingPreviewState.nodeId !== nodeId)
  ) {
    return false;
  }

  editor.pathEditingPreviewState = null;
  editor.notifyPathEditingPreviewChanged();
  return true;
};

export const commitPathEditingPreview = (
  editor: Editor,
  nodeId: string | null = editor.pathEditingNodeId
) => {
  const preview = getPathEditingPreview(editor, nodeId);

  if (!preview) {
    return false;
  }

  const didUpdate = editor.updateEditablePath(
    preview.nodeId,
    preview.contours,
    preview.options || undefined
  );
  clearPathEditingPreview(editor, preview.nodeId);
  return didUpdate;
};

export const notifyPathEditingPreviewChanged = (editor: Editor) => {
  editor.pathEditingPreviewRevision += 1;

  for (const listener of editor.pathEditingPreviewListeners) {
    listener();
  }
};

export const subscribePathEditingPreview = (
  editor: Editor,
  listener: () => void
) => {
  editor.pathEditingPreviewListeners.add(listener);

  return () => {
    editor.pathEditingPreviewListeners.delete(listener);
  };
};
