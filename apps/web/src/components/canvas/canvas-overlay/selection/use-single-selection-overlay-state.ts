import { useMemo } from "react";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorPreviewValue } from "../../../../editor-react/use-editor-preview-value";
import { useEditorSelectionDragPreviewValue } from "../../../../editor-react/use-editor-selection-drag-preview-value";
import { useEditorSurfaceValue } from "../../../../editor-react/use-editor-surface-value";
import { useEditorValue } from "../../../../editor-react/use-editor-value";
import { useEditorViewportValue } from "../../../../editor-react/use-editor-viewport-value";
import { getHostRectFromNodeFrame } from "../canvas-overlay-geometry";
import { getTextPathTransformTargetStyle } from "../text/path-geometry";
import {
  getSingleSelectionResizePreviewFrame,
  getSingleSelectionRotatePreviewDelta,
} from "./single-selection-styles";

const EMPTY_PREVIEW = { x: 0, y: 0 };

export const useSingleSelectionOverlayState = (
  nodeId: string,
  isResizable: boolean
) => {
  const editor = useEditor();
  const isShapeNode = useEditorValue((activeEditor) => {
    return activeEditor.nodes.get(nodeId)?.type === "shape";
  });
  const isArtboardNode = useEditorValue((activeEditor) => {
    return activeEditor.nodes.get(nodeId)?.type === "artboard";
  });
  const isImageNode = useEditorValue((activeEditor) => {
    return activeEditor.nodes.get(nodeId)?.type === "image";
  });
  const usesBoxResize = isShapeNode || isArtboardNode || isImageNode;
  const rasterResizePending = useEditorPreviewValue((activeEditor) => {
    return Boolean(activeEditor.raster.getResizeState(nodeId));
  });
  const resizeEnabled = isResizable && !rasterResizePending;
  const isPathEditing = useEditorValue((activeEditor, state) => {
    return (
      state.pathEditingNodeId === nodeId &&
      activeEditor.tools.pathEditing.isActive(nodeId)
    );
  });
  const frame = useEditorValue((activeEditor) => {
    return activeEditor.nodes.getTransformFrame(nodeId);
  });
  const selectionPreview = useEditorSelectionDragPreviewValue(
    (activeEditor) => {
      return {
        delta:
          activeEditor.nodes.getSelectionPreviewDelta([nodeId]) ||
          EMPTY_PREVIEW,
        resizeFrame: getSingleSelectionResizePreviewFrame(activeEditor, nodeId),
        rotation: getSingleSelectionRotatePreviewDelta(activeEditor, nodeId),
      };
    }
  );
  const overlayRotationDegrees = useEditorValue((activeEditor) => {
    return activeEditor.nodes.getRotation(nodeId);
  });
  const pathEditOverlayState = useEditorSurfaceValue((activeEditor) => {
    if (!isPathEditing) {
      return null;
    }

    return {
      geometry: activeEditor.nodes.getGeometry(nodeId),
      node: activeEditor.nodes.get(nodeId),
    };
  });
  const cameraRevision = useEditorViewportValue((activeEditor) =>
    activeEditor.viewport.getPresentationRevision()
  );

  const overlayRect = useMemo(() => {
    if (
      isPathEditing &&
      pathEditOverlayState?.geometry &&
      pathEditOverlayState.node &&
      "transform" in pathEditOverlayState.node
    ) {
      const targetStyle = getTextPathTransformTargetStyle(
        editor,
        pathEditOverlayState.node,
        pathEditOverlayState.geometry,
        selectionPreview.delta,
        true
      );

      if (!targetStyle) {
        return null;
      }

      return {
        height: Number.parseFloat(targetStyle.height || "0"),
        left: Number.parseFloat(targetStyle.left || "0"),
        top: Number.parseFloat(targetStyle.top || "0"),
        transform: targetStyle.transform,
        width: Number.parseFloat(targetStyle.width || "0"),
      };
    }

    const hostRect = getHostRectFromNodeFrame(
      editor,
      selectionPreview.resizeFrame || frame
    );

    if (!hostRect) {
      return null;
    }

    const previewRotation = overlayRotationDegrees + selectionPreview.rotation;
    const previewTransform = selectionPreview.rotation
      ? `rotate(${previewRotation}deg)`
      : hostRect.transform;

    return {
      ...hostRect,
      left: hostRect.left + selectionPreview.delta.x * editor.viewport.zoom,
      top: hostRect.top + selectionPreview.delta.y * editor.viewport.zoom,
      transform: previewTransform,
    };
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- the camera moves the projected rect
  }, [
    cameraRevision,
    editor,
    frame,
    isPathEditing,
    overlayRotationDegrees,
    pathEditOverlayState,
    selectionPreview,
  ]);

  return {
    editor,
    isArtboardNode,
    overlayRect,
    overlayRotationDegrees,
    resizeEnabled,
    usesBoxResize,
  };
};
