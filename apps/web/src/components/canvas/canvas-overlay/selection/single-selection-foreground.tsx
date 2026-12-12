import { useRef, useState } from "react";
import { CanvasContextMenu } from "../../canvas-context-menu";
import { getCanvasScaleCursor } from "../../canvas-cursor-assets";
import { openCanvasNodeEditingMode } from "../../canvas-node-editing";
import {
  getScaleCursorRotationDegrees,
  type TransformCorner,
} from "../transform-cursor-angle";
import { useActiveTransformCursor } from "../use-active-transform-cursor";
import { CanvasSelectionGhost } from "../visuals/selection-ghost";
import { getRotateCursorForCorner } from "./selection-foreground-math";
import { startSingleSelectionDrag } from "./single-selection-drag";
import {
  edgeCursorClassName,
  edgeHitAreaStyle,
  edgeLineStyle,
  handlePositionStyle,
  handleTransformStyle,
  resizeCursorClassName,
  ROTATION_ZONE_SIZE,
  rotationZoneStyle,
} from "./single-selection-styles";
import {
  startSingleSelectionResize,
  startSingleSelectionRotate,
} from "./single-selection-transform";
import { useSingleSelectionOverlayState } from "./use-single-selection-overlay-state";

interface CanvasSingleSelectionForegroundProps {
  isDraggable: boolean;
  isResizable: boolean;
  isRotatable: boolean;
  nodeId: string;
  selectionGhost: {
    bbox: {
      height: number;
      maxX: number;
      maxY: number;
      minX: number;
      minY: number;
      width: number;
    };
    nodeId: string;
    paths: Array<{
      d: string;
      key?: string;
      transform?: string | null;
    }>;
  } | null;
}

export const CanvasSingleSelectionForeground = ({
  isDraggable,
  isResizable,
  isRotatable,
  nodeId,
  selectionGhost,
}: CanvasSingleSelectionForegroundProps) => {
  const {
    editor,
    isArtboardNode,
    overlayRect,
    overlayRotationDegrees,
    resizeEnabled,
    usesBoxResize,
  } = useSingleSelectionOverlayState(nodeId, isResizable);
  const edgeElementsRef = useRef<
    Record<"e" | "n" | "s" | "w", HTMLDivElement | null>
  >({
    e: null,
    n: null,
    s: null,
    w: null,
  });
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

  if (!overlayRect) {
    return null;
  }

  const cursorClassName = "canvas-cursor-default";

  return (
    <CanvasContextMenu nodeId={nodeId}>
      <div
        className={`canvas-moveable canvas-single-selection moveable-control-box absolute ${cursorClassName}`}
        onDoubleClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          openCanvasNodeEditingMode(editor, nodeId, {
            clientPoint: {
              x: event.clientX,
              y: event.clientY,
            },
          });
        }}
        onPointerDown={(event) =>
          startSingleSelectionDrag({
            editor,
            event,
            isArtboardNode,
            isDraggable,
            nodeId,
          })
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
        <CanvasSelectionGhost ghost={selectionGhost} />

        {(["n", "s", "w", "e"] as const).map((edge) => {
          return (
            <div
              aria-disabled={!resizeEnabled || undefined}
              className={`absolute ${usesBoxResize ? edgeCursorClassName[edge] : ""}`}
              data-edge={edge}
              key={edge}
              onPointerDown={
                usesBoxResize && resizeEnabled
                  ? (event) =>
                      startSingleSelectionResize({
                        edgeElementsRef,
                        editor,
                        event,
                        handle: edge,
                        handleElementsRef,
                        nodeId,
                        resizeEnabled,
                        setActiveResizeCorner,
                        usesBoxResize,
                      })
                  : undefined
              }
              ref={(element) => {
                edgeElementsRef.current[edge] = element;
              }}
              style={{
                ...edgeHitAreaStyle[edge],
                pointerEvents: usesBoxResize && resizeEnabled ? "auto" : "none",
              }}
            >
              <div
                className="moveable-line absolute"
                style={edgeLineStyle[edge]}
              />
            </div>
          );
        })}

        {(["nw", "ne", "sw", "se"] as const).map((corner) => {
          return (
            <div key={corner}>
              {isRotatable ? (
                <div
                  className="canvas-rotation-zone canvas-single-node-rotation-zone canvas-cursor-rotate pointer-events-auto absolute"
                  data-corner={corner}
                  onPointerDown={(event) =>
                    startSingleSelectionRotate({
                      corner,
                      editor,
                      event,
                      isRotatable,
                      nodeId,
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
                className={`moveable-control moveable-${corner} canvas-single-node-control pointer-events-auto absolute ${resizeCursorClassName[corner]}`}
                disabled={!resizeEnabled}
                onPointerDown={(event) =>
                  startSingleSelectionResize({
                    edgeElementsRef,
                    editor,
                    event,
                    handle: corner,
                    handleElementsRef,
                    nodeId,
                    resizeEnabled,
                    setActiveResizeCorner,
                    usesBoxResize,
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
