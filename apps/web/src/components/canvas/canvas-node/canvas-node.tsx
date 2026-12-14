import { memo, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { PERF_COUNTERS } from "@/performance/telemetry";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { CanvasContextMenu } from "../canvas-context-menu";
import { openCanvasNodeEditingMode } from "../canvas-node-editing";
import { CanvasNodeArtContent } from "./canvas-node-art-content";
import { handleCanvasNodePointerDown } from "./canvas-node-pointer-down";
import {
  getCanvasHoverNodeId,
  getCanvasInteractionNodeId,
} from "./node-interactions";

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
      const targetNodeId = editor.nodes.getSelectionTargetId(nodeId) || nodeId;

      return {
        contextMenuNodeId: targetNodeId,
        isSelectionTargetSelected: editor.selection.isSelected(targetNodeId),
      };
    }
  );
  const rasterHitArea = useEditorValue((editor) => {
    const node = editor.nodes.get(nodeId);
    const writableBounds = editor.raster.getWritableBounds(nodeId);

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
          editor.nodes.registerElement(nodeId, element);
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
              if (!editor.selection.isSelected(contextMenuNodeId)) {
                editor.selection.select(contextMenuNodeId);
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
            onPointerDown={(event) =>
              handleCanvasNodePointerDown({ editor, event, nodeId })
            }
            onPointerEnter={(event) => {
              const { activeTool, spacePressed } = editor.getState();

              if (spacePressed || activeTool !== "pointer") {
                return;
              }

              editor.selection.setHoveredNode(
                getCanvasHoverNodeId(editor, event, nodeId)
              );
            }}
            onPointerLeave={() => {
              if (!editor.selection.hoveredNodeId) {
                return;
              }

              const hoverTargetNodeId =
                editor.nodes.getSelectionTargetId(nodeId) || nodeId;

              if (editor.selection.hoveredNodeId !== hoverTargetNodeId) {
                return;
              }

              editor.selection.setHoveredNode(null);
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

              if (editor.selection.hoveredNodeId === hoverTargetNodeId) {
                return;
              }

              editor.selection.setHoveredNode(hoverTargetNodeId);
            }}
            style={rasterHitArea || { left: 0, top: 0 }}
            type="button"
          />
        </CanvasContextMenu>
      </div>
    </div>
  );
};

const CanvasNodeComponent = ({ nodeId }: { nodeId: string }) => {
  const nodeExists = useEditorValue((editor) => {
    return Boolean(editor.nodes.get(nodeId));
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
