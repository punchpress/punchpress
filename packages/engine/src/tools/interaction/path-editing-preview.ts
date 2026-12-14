import type { VectorContourDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { measurePerf } from "../../perf-hooks";
import { PERF_SPANS } from "../../perf-labels";

export interface PathEditingPreviewState {
  contours: VectorContourDocument[];
  nodeId: string;
  options: Record<string, unknown> | null;
}

export const getPathEditingPreview = (
  editor: Editor,
  nodeId: string | null = editor.tools.pathEditing.nodeId
): PathEditingPreviewState | null => {
  if (!(
    nodeId &&
    editor.pathEditingPreviewState?.nodeId === nodeId &&
    editor.tools.pathEditing.nodeId === nodeId
  )) {
    return null;
  }

  return editor.pathEditingPreviewState;
};

export const getPathEditingPreviewContours = (
  editor: Editor,
  nodeId: string | null = editor.tools.pathEditing.nodeId
) => {
  return getPathEditingPreview(editor, nodeId)?.contours || null;
};

export const setPathEditingPreview = (
  editor: Editor,
  nodeId: string | null | undefined,
  contours: VectorContourDocument[] | null | undefined,
  options?: Record<string, unknown> | null
) => {
  if (!(nodeId && contours && editor.tools.pathEditing.nodeId === nodeId)) {
    return false;
  }

  measurePerf(PERF_SPANS.pathEditPreviewSet, () => {
    editor.pathEditingPreviewState = {
      contours,
      nodeId,
      options: options || null,
    };
    editor.tools.pathEditing.notifyPreviewChanged();
  });

  return true;
};

export const clearPathEditingPreview = (
  editor: Editor,
  nodeId: string | null = editor.tools.pathEditing.nodeId
) => {
  if (
    !editor.pathEditingPreviewState ||
    (nodeId && editor.pathEditingPreviewState.nodeId !== nodeId)
  ) {
    return false;
  }

  editor.pathEditingPreviewState = null;
  editor.tools.pathEditing.notifyPreviewChanged();
  return true;
};

export const commitPathEditingPreview = (
  editor: Editor,
  nodeId: string | null = editor.tools.pathEditing.nodeId
) => {
  const preview = getPathEditingPreview(editor, nodeId);

  if (!preview) {
    return false;
  }

  const didUpdate = editor.document.paths.updateEditable(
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
