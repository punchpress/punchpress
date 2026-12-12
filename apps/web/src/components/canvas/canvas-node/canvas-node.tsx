import { PERF_COUNTERS, PERF_SPANS } from "@punchpress/engine";
import { memo, type ReactNode, useMemo } from "react";
import { cn } from "@/lib/utils";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorSurfaceSelection } from "../../../editor-react/use-editor-surface-selection";
import { useEditorSurfaceValue } from "../../../editor-react/use-editor-surface-value";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import {
  getInteractionTimingStart,
  logInteractionCheckpoint,
  logInteractionNextPaint,
} from "../../../performance/interaction-timing-log";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { CanvasContextMenu } from "../canvas-context-menu";
import { openCanvasNodeEditingMode } from "../canvas-node-editing";
import { startCanvasToolPlacementSession } from "../canvas-tool-placement-session";
import { CanvasNodeArt } from "./canvas-node-art";
import {
  getMemoizedNodeArtState,
  getResizePreviewNode,
  selectNodeArtInputs,
} from "./node-art-state";
import {
  clearSelectionFromUnpaintedNodeHit,
  getCanvasHoverNodeId,
  getCanvasInteractionNodeId,
  getCanvasPoint,
  handleNodeToolIdlePointerDown,
  recordPointerHandlerSpan,
  shouldDeferNodeToolIdleSelection,
  shouldDirectEnterPathEditing,
  shouldIgnoreCanvasNodePointerDown,
  shouldStartNodeDrag,
  startCanvasNodeDragSession,
} from "./node-interactions";

// Every mounted shell runs its selectors on every store write, so a shell
// subscribes only to what it renders; handlers read tool state when called.
const CanvasNodeShell = ({
  children,
  nodeId,
}: {
  children: ReactNode;
  nodeId: string;
}) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderCanvasNode);
  const editor = useEditor();
  const { contextMenuNodeId, isSelectionTargetSelected } = useEditorValue(
    (editor) => {
      const targetNodeId = editor.getSelectionTargetNodeId(nodeId) || nodeId;

      return {
        contextMenuNodeId: targetNodeId,
        isSelectionTargetSelected: editor.isSelected(targetNodeId),
      };
    }
  );
  const rasterHitArea = useEditorValue((editor) => {
    const node = editor.getNode(nodeId);
    const writableBounds = editor.getRasterWritableBounds(nodeId);

    if (!(node?.type === "image" && writableBounds)) {
      return null;
    }

    return {
      height: node.height,
      left: -writableBounds.x,
      top: -writableBounds.y,
      width: node.width,
    };
  });
  const cursorClassName = "canvas-cursor-default";

  return (
    <div
      className="pointer-events-none absolute"
      data-node-shell="true"
      style={{
        contain: "layout style",
      }}
    >
      <div
        className="canvas-node pointer-events-none absolute h-full w-full"
        data-node-id={nodeId}
        data-selected={isSelectionTargetSelected ? "true" : "false"}
        ref={(element) => {
          editor.registerNodeElement(nodeId, element);
        }}
        style={{
          transformOrigin: "center center",
        }}
      >
        {children}
        <CanvasContextMenu nodeId={contextMenuNodeId}>
          <button
            className={cn(
              "pointer-events-auto absolute block h-full w-full appearance-none border-0 bg-transparent p-0",
              cursorClassName
            )}
            onContextMenuCapture={() => {
              if (!editor.isSelected(contextMenuNodeId)) {
                editor.select(contextMenuNodeId);
              }
            }}
            onDoubleClick={(event) => {
              const { activeTool } = editor.getState();
              const interactionNodeId = getCanvasInteractionNodeId(
                editor,
                activeTool,
                nodeId,
                event
              );

              openCanvasNodeEditingMode(editor, interactionNodeId, {
                clientPoint: {
                  x: event.clientX,
                  y: event.clientY,
                },
              });
            }}
            onPointerDown={(event) => {
              const { activeTool, spacePressed } = editor.getState();
              const pointerHandleStartedAt = performance.now();

              try {
                const timingStartedAt = getInteractionTimingStart();

                if (
                  shouldIgnoreCanvasNodePointerDown({
                    activeTool,
                    event,
                    spacePressed,
                  })
                ) {
                  return;
                }

                if (event.detail >= 2) {
                  event.preventDefault();
                  event.stopPropagation();
                  const interactionNodeId = getCanvasInteractionNodeId(
                    editor,
                    activeTool,
                    nodeId,
                    event
                  );

                  openCanvasNodeEditingMode(editor, interactionNodeId, {
                    clientPoint: {
                      x: event.clientX,
                      y: event.clientY,
                    },
                  });
                  return;
                }

                if (shouldDeferNodeToolIdleSelection(editor, activeTool)) {
                  handleNodeToolIdlePointerDown({
                    activeTool,
                    editor,
                    event,
                    nodeId,
                    spacePressed,
                  });
                  return;
                }

                const interactionNodeId = getCanvasInteractionNodeId(
                  editor,
                  activeTool,
                  nodeId,
                  event
                );
                const node = interactionNodeId
                  ? editor.getNode(interactionNodeId)
                  : null;

                if (!(interactionNodeId && node)) {
                  clearSelectionFromUnpaintedNodeHit({
                    activeTool,
                    editor,
                    event,
                  });
                  logInteractionCheckpoint(
                    "canvas.nodePointerDown.unpaintedClear",
                    timingStartedAt,
                    {
                      nodeId,
                      selectedNodeCount: editor.selectedNodeIds.length,
                    }
                  );
                  logInteractionNextPaint(
                    "canvas.nodePointerDown.unpaintedClear",
                    timingStartedAt,
                    () => ({
                      selectedNodeCount: editor.selectedNodeIds.length,
                    })
                  );
                  return;
                }

                if (
                  shouldDirectEnterPathEditing({
                    editor,
                    event,
                    nodeId: interactionNodeId,
                  })
                ) {
                  event.preventDefault();
                  event.stopPropagation();
                  editor.startPathEditing(interactionNodeId);
                  return;
                }

                const nodeEditCapabilities =
                  editor.getNodeEditCapabilities(interactionNodeId);
                const canDragWithActiveTool =
                  activeTool === "pointer" ||
                  Boolean(
                    activeTool === "node" &&
                    editor.isPathEditing(interactionNodeId) &&
                    nodeEditCapabilities?.pathEditingOverlayMode ===
                      "keep-transform"
                  );
                const interactionSelectionTargetNodeId =
                  editor.getSelectionTargetNodeId(interactionNodeId) ||
                  interactionNodeId;
                const isInteractionSelectionTargetSelected = editor.isSelected(
                  interactionSelectionTargetNodeId
                );
                const shouldStartDragging = shouldStartNodeDrag({
                  editor,
                  event,
                  isSelectionTargetSelected:
                    isInteractionSelectionTargetSelected,
                  node,
                  nodeEditCapabilities,
                });

                const placementSession = editor.dispatchNodePointerDown({
                  event,
                  node,
                  point: getCanvasPoint(editor, event.clientX, event.clientY),
                });

                if (
                  startCanvasToolPlacementSession({
                    editor,
                    event,
                    getCanvasPoint: (clientX: number, clientY: number) =>
                      getCanvasPoint(editor, clientX, clientY),
                    session: placementSession,
                  })
                ) {
                  return;
                }

                if (!canDragWithActiveTool) {
                  return;
                }

                if (shouldStartDragging) {
                  startCanvasNodeDragSession({
                    editor,
                    event,
                    isSelectionTargetSelected:
                      isInteractionSelectionTargetSelected,
                    nodeId: interactionNodeId,
                  });
                }
              } finally {
                recordPointerHandlerSpan(
                  PERF_SPANS.pointerDownHandle,
                  pointerHandleStartedAt
                );
              }
            }}
            onPointerEnter={(event) => {
              const { activeTool, spacePressed } = editor.getState();

              if (spacePressed || activeTool !== "pointer") {
                return;
              }

              editor.setHoveredNode(
                getCanvasHoverNodeId(editor, event, nodeId)
              );
            }}
            onPointerLeave={() => {
              if (!editor.hoveredNodeId) {
                return;
              }

              const hoverTargetNodeId =
                editor.getSelectionTargetNodeId(nodeId) || nodeId;

              if (editor.hoveredNodeId !== hoverTargetNodeId) {
                return;
              }

              editor.setHoveredNode(null);
            }}
            onPointerMove={(event) => {
              const { activeTool, spacePressed } = editor.getState();

              if (
                spacePressed ||
                activeTool !== "pointer" ||
                event.buttons !== 0
              ) {
                return;
              }

              const hoverTargetNodeId = getCanvasHoverNodeId(
                editor,
                event,
                nodeId
              );

              if (editor.hoveredNodeId === hoverTargetNodeId) {
                return;
              }

              editor.setHoveredNode(hoverTargetNodeId);
            }}
            style={rasterHitArea || { left: 0, top: 0 }}
            type="button"
          />
        </CanvasContextMenu>
      </div>
    </div>
  );
};

const CanvasStandardNodeArt = ({ nodeId }: { nodeId: string }) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderCanvasNodeArt);
  const artInputs = useEditorValue((editor, state) =>
    selectNodeArtInputs(editor, state, nodeId)
  );
  const resizePreviewNode = useEditorSurfaceSelection((editor) =>
    getResizePreviewNode(editor, nodeId)
  );
  const paintPreview = useEditorSurfaceSelection((editor) =>
    editor.getSelectionColorPreviewForNode(nodeId)
  );
  const editor = useEditor();
  const artState = useMemo(
    () =>
      getMemoizedNodeArtState(editor, nodeId, artInputs, 0, resizePreviewNode),
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- paintPreview re-derives paint from live preview state
    [artInputs, editor, nodeId, paintPreview, resizePreviewNode]
  );

  if (!artState) {
    return null;
  }

  const writableBounds = editor.getRasterWritableBounds(nodeId);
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
    : durablePresentationBounds || artState.bbox;
  const node = editor.getNode(nodeId);
  const parentNode = node?.parentId ? editor.getNode(node.parentId) : null;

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
      isEditing={artState.isEditing}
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
    return editor.getInteractionPreviewRevision();
  });
  const paintPreview = useEditorSurfaceValue((editor) =>
    editor.getSelectionColorPreviewForNode(nodeId)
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

const CanvasNodeArtContent = ({ nodeId }: { nodeId: string }) => {
  const isVectorNode = useEditorValue((editor) => {
    return editor.getNode(nodeId)?.type === "vector";
  });

  return isVectorNode ? (
    <CanvasVectorNodeArt nodeId={nodeId} />
  ) : (
    <CanvasStandardNodeArt nodeId={nodeId} />
  );
};

const CanvasNodeComponent = ({ nodeId }: { nodeId: string }) => {
  const nodeExists = useEditorValue((editor) => {
    return Boolean(editor.getNode(nodeId));
  });

  if (!nodeExists) {
    return null;
  }

  return (
    <CanvasNodeShell nodeId={nodeId}>
      <CanvasNodeArtContent nodeId={nodeId} />
    </CanvasNodeShell>
  );
};

export const CanvasNode = memo(CanvasNodeComponent);
