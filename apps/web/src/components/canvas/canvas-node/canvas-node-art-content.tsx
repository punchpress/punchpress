import { useMemo } from "react";
import { PERF_COUNTERS } from "@/performance/telemetry";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorSurfaceSelection } from "../../../editor-react/use-editor-surface-selection";
import { useEditorSurfaceValue } from "../../../editor-react/use-editor-surface-value";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { CanvasNodeArt } from "./canvas-node-art";
import {
  getMemoizedNodeArtState,
  getResizePreviewNode,
  selectNodeArtInputs,
} from "./node-art-state";

const CanvasStandardNodeArt = ({ nodeId }: { nodeId: string }) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderCanvasNodeArt);
  const artInputs = useEditorValue((editor, state) =>
    selectNodeArtInputs(editor, state, nodeId)
  );
  const audition = useEditorSurfaceSelection((editor) =>
    editor.nodes.fonts.getAudition(nodeId)
  );
  const resizePreviewNode = useEditorSurfaceSelection((editor) =>
    getResizePreviewNode(editor, nodeId)
  );
  const paintPreview = useEditorSurfaceSelection((editor) =>
    editor.selection.colors.getPreviewForNode(nodeId)
  );
  const editor = useEditor();
  const artState = useMemo(
    () =>
      getMemoizedNodeArtState(
        editor,
        nodeId,
        artInputs,
        0,
        audition ?? resizePreviewNode
      ),
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- paintPreview re-derives paint from live preview state
    [artInputs, editor, nodeId, paintPreview, resizePreviewNode, audition]
  );

  if (!artState) {
    return null;
  }

  const writableBounds = editor.raster.getWritableBounds(nodeId);
  const durablePresentationBounds = writableBounds
    ? {
        height: writableBounds.height,
        maxX: writableBounds.x + writableBounds.width,
        maxY: writableBounds.y + writableBounds.height,
        minX: writableBounds.x,
        minY: writableBounds.y,
        width: writableBounds.width,
      }
    : null;
  const presentationBounds = resizePreviewNode
    ? artState.bbox
    : (audition && editor.nodes.getRenderGeometry(nodeId)?.bbox) ||
      durablePresentationBounds ||
      artState.bbox;
  const node = editor.nodes.get(nodeId);
  const parentNode = node?.parentId ? editor.nodes.get(node.parentId) : null;

  return (
    <CanvasNodeArt
      allowImageOverflow={Boolean(
        artState.image && parentNode?.type === "artboard"
      )}
      bbox={presentationBounds}
      effects={artState.effects}
      fallbackPaint={artState.fallbackPaint}
      fallbackText={artState.fallbackText}
      height={Math.max(1, presentationBounds.height)}
      image={artState.image}
      isEditing={!audition && artState.isEditing}
      isEditingText={artState.isEditingText}
      isInteractionProxy={artState.isInteractionProxy}
      objects={artState.objects}
      opacity={artState.opacity}
      renderRootNodeId={nodeId}
      renderTree={artState.renderTree}
      width={Math.max(1, presentationBounds.width)}
    />
  );
};

const CanvasVectorNodeArt = ({ nodeId }: { nodeId: string }) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderCanvasNodeArt);
  const artInputs = useEditorValue((editor, state) =>
    selectNodeArtInputs(editor, state, nodeId)
  );
  const previewRevision = useEditorSurfaceValue((editor) => {
    return editor.selection.preview.getInteractionRevision();
  });
  const paintPreview = useEditorSurfaceValue((editor) =>
    editor.selection.colors.getPreviewForNode(nodeId)
  );
  const editor = useEditor();
  const artState = useMemo(
    () => getMemoizedNodeArtState(editor, nodeId, artInputs, previewRevision),
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- paintPreview re-derives paint from live preview state
    [artInputs, editor, nodeId, paintPreview, previewRevision]
  );

  return artState ? (
    <CanvasNodeArt
      bbox={artState.bbox}
      effects={artState.effects}
      fallbackPaint={artState.fallbackPaint}
      fallbackText={artState.fallbackText}
      height={Math.max(1, artState.bbox.height)}
      image={artState.image}
      isEditing={artState.isEditing}
      isInteractionProxy={artState.isInteractionProxy}
      objects={artState.objects}
      opacity={artState.opacity}
      renderRootNodeId={nodeId}
      renderTree={artState.renderTree}
      width={Math.max(1, artState.bbox.width)}
    />
  ) : null;
};

export const CanvasNodeArtContent = ({ nodeId }: { nodeId: string }) => {
  const isVectorNode = useEditorValue((editor) => {
    return editor.nodes.get(nodeId)?.type === "vector";
  });

  return isVectorNode ? (
    <CanvasVectorNodeArt nodeId={nodeId} />
  ) : (
    <CanvasStandardNodeArt nodeId={nodeId} />
  );
};
