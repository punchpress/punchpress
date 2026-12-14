import { useCallback, useMemo, useRef, useState } from "react";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorSelectionDragPreviewValue } from "../../../../editor-react/use-editor-selection-drag-preview-value";
import { useEditorValue } from "../../../../editor-react/use-editor-value";
import { useEditorViewportValue } from "../../../../editor-react/use-editor-viewport-value";
import { CanvasContextMenu } from "../../canvas-context-menu";
import { getCanvasScaleCursor } from "../../canvas-cursor-assets";
import {
  getHostRectFromCanvasBounds,
  getHostRectFromNodeFrame,
} from "../canvas-overlay-geometry";
import {
  getScaleCursorRotationDegrees,
  getTransformRotationDegrees,
  type TransformCorner,
} from "../transform-cursor-angle";
import { useActiveTransformCursor } from "../use-active-transform-cursor";
import {
  getMultiSelectionResizePreviewBounds,
  getMultiSelectionRotatePreviewDelta,
  handleMultiSelectionDoubleClick,
  startMultiSelectionDrag,
} from "./multi-selection-drag";
import {
  startMultiSelectionResize,
  startMultiSelectionRotate,
} from "./multi-selection-transform";
import { getRotateCursorForCorner } from "./selection-foreground-math";
import {
  CORNERS,
  handlePositionStyle,
  handleTransformStyle,
  resizeCursorClassName,
  ROTATION_ZONE_SIZE,
  rotationZoneStyle,
} from "./selection-handle-styles";

export const CanvasMultiSelectionForeground = ({
  isDraggable,
  isResizable,
  isRotatable,
  nodeIds,
  selectedGroupNodeId,
}: {
  isDraggable: boolean;
  isResizable: boolean;
  isRotatable: boolean;
  nodeIds: string[];
  selectedGroupNodeId: string | null;
}) => {
  const editor = useEditor();
  const handleElementsRef = useRef<
    Record<"ne" | "nw" | "se" | "sw", HTMLButtonElement | null>
  >({
    ne: null,
    nw: null,
    se: null,
    sw: null,
  });
  const [activeResizeCorner, setActiveResizeCorner] =
    useState<TransformCorner | null>(null);
  const [activeRotateCursor, setActiveRotateCursor] = useState<string | null>(
    null
  );
  const selectFrame = useCallback(
    (activeEditor: ReturnType<typeof useEditor>) => {
      return activeEditor.nodes.getSelectionTransformFrame(nodeIds, {
        includePreview: false,
      });
    },
    [nodeIds]
  );
  const frame = useEditorValue(selectFrame);
  const selectionPreview = useEditorSelectionDragPreviewValue((editor) => {
    return {
      delta: editor.nodes.getSelectionPreviewDelta(nodeIds) || { x: 0, y: 0 },
      rotation: getMultiSelectionRotatePreviewDelta(editor, nodeIds),
      resizeBounds: getMultiSelectionResizePreviewBounds(
        editor,
        frame,
        nodeIds
      ),
    };
  });
  const overlayRotationDegrees = getTransformRotationDegrees(
    (frame as { transform?: string } | null)?.transform
  );
  const cameraRevision = useEditorViewportValue((activeEditor) =>
    activeEditor.viewport.getPresentationRevision()
  );

  const overlayRect = useMemo(() => {
    const hostRect = selectionPreview.resizeBounds
      ? getHostRectFromCanvasBounds(editor, selectionPreview.resizeBounds)
      : getHostRectFromNodeFrame(editor, frame);

    if (!hostRect) {
      return null;
    }

    const previewRotation = overlayRotationDegrees + selectionPreview.rotation;
    const previewTransform =
      selectionPreview.resizeBounds || selectionPreview.rotation
        ? `rotate(${previewRotation}deg)`
        : (hostRect as { transform?: string }).transform;

    return {
      ...hostRect,
      left: hostRect.left + selectionPreview.delta.x * editor.viewport.zoom,
      top: hostRect.top + selectionPreview.delta.y * editor.viewport.zoom,
      transform: previewTransform,
    };
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- the camera moves the projected rect
  }, [cameraRevision, editor, frame, overlayRotationDegrees, selectionPreview]);
  const activeTransformCursor =
    activeRotateCursor ??
    (activeResizeCorner !== null
      ? getCanvasScaleCursor(
          getScaleCursorRotationDegrees(
            activeResizeCorner,
            overlayRotationDegrees
          )
        )
      : null);

  useActiveTransformCursor(activeTransformCursor);

  if (!(overlayRect && nodeIds.length > 0)) {
    return null;
  }

  const cursorClassName = "canvas-cursor-default";
  const contextMenuNodeId = nodeIds[0] || selectedGroupNodeId || null;

  return (
    <CanvasContextMenu nodeId={contextMenuNodeId}>
      <div
        className={`canvas-moveable canvas-multi-selection moveable-control-box absolute ${cursorClassName}`}
        onDoubleClick={(event) =>
          handleMultiSelectionDoubleClick({
            editor,
            event,
            selectedGroupNodeId,
          })
        }
        onPointerDown={(event) =>
          startMultiSelectionDrag({ editor, event, isDraggable, nodeIds })
        }
        style={{
          height: `${overlayRect.height}px`,
          left: `${overlayRect.left}px`,
          top: `${overlayRect.top}px`,
          transform: overlayRect.transform,
          transformOrigin: "center center",
          width: `${overlayRect.width}px`,
        }}
      >
        <div
          className="moveable-line absolute top-0 left-0 w-full"
          style={{ height: "1.5px" }}
        />
        <div
          className="moveable-line absolute bottom-0 left-0 w-full"
          style={{ height: "1.5px" }}
        />
        <div
          className="moveable-line absolute top-0 left-0 h-full"
          style={{ width: "1.5px" }}
        />
        <div
          className="moveable-line absolute top-0 right-0 h-full"
          style={{ width: "1.5px" }}
        />

        {CORNERS.map((corner) => {
          return (
            <div key={corner}>
              {isRotatable ? (
                <div
                  className="canvas-rotation-zone canvas-multi-node-rotation-zone canvas-cursor-rotate pointer-events-auto absolute"
                  data-corner={corner}
                  onPointerDown={(event) =>
                    startMultiSelectionRotate({
                      corner,
                      editor,
                      event,
                      isRotatable,
                      nodeIds,
                      overlayRect,
                      overlayRotationDegrees,
                      setActiveRotateCursor,
                    })
                  }
                  style={{
                    ...rotationZoneStyle[corner],
                    cursor: getRotateCursorForCorner(
                      corner,
                      overlayRotationDegrees
                    ),
                    height: `${ROTATION_ZONE_SIZE}px`,
                    width: `${ROTATION_ZONE_SIZE}px`,
                  }}
                />
              ) : null}

              <button
                className={`moveable-control moveable-${corner} canvas-multi-node-control pointer-events-auto absolute ${resizeCursorClassName[corner]}`}
                onPointerDown={(event) =>
                  startMultiSelectionResize({
                    corner,
                    editor,
                    event,
                    handleElements: handleElementsRef.current,
                    isResizable,
                    nodeIds,
                    setActiveResizeCorner,
                  })
                }
                ref={(element) => {
                  handleElementsRef.current[corner] = element;
                }}
                style={{
                  ...handlePositionStyle[corner],
                  cursor: getCanvasScaleCursor(
                    getScaleCursorRotationDegrees(
                      corner,
                      overlayRotationDegrees
                    )
                  ),
                  transform: handleTransformStyle[corner],
                }}
                type="button"
              />
            </div>
          );
        })}
      </div>
    </CanvasContextMenu>
  );
};
