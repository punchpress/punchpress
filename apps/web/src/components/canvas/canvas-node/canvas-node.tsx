import { memo } from "react";
import { cn } from "@/lib/utils";
import { PERF_COUNTERS } from "@/performance/telemetry";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { openCanvasNodeEditingMode } from "../canvas-node-editing";
import { CanvasNodeArtContent } from "./canvas-node-art-content";
import { handleCanvasNodePointerDown } from "./canvas-node-pointer-down";
import {
  getCanvasHoverNodeId,
  getCanvasInteractionNodeId,
} from "./node-interactions";

// WARNING: Don't add paint containment. It clips art that overflows the shell, so rotated artwork gets cut into an octagon (2026-05).
const SHELL_CONTAIN_STYLE = { contain: "layout style" } as const;
const NODE_ORIGIN_STYLE = { transformOrigin: "center center" } as const;
const DEFAULT_HIT_STYLE = { left: 0, top: 0 } as const;

const CanvasNodeComponent = ({ nodeId }: { nodeId: string }) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderCanvasNode);
  const editor = useEditor();
  const shellData = useEditorValue((activeEditor, state) => {
    const node = activeEditor.nodes.get(nodeId);

    if (!node) {
      return null;
    }

    let isSelectionTargetSelected = false;

    if (state.selectedNodeIds.length > 0) {
      const targetNodeId =
        activeEditor.nodes.getSelectionTargetId(nodeId) || nodeId;
      isSelectionTargetSelected =
        activeEditor.selection.isSelected(targetNodeId);
    }

    let hitHeight = -1;
    let hitLeft = 0;
    let hitTop = 0;
    let hitWidth = -1;

    if (node.type === "image") {
      const writableBounds = activeEditor.raster.getWritableBounds(nodeId);

      if (writableBounds) {
        hitHeight = node.height;
        hitLeft = -writableBounds.x;
        hitTop = -writableBounds.y;
        hitWidth = node.width;
      }
    }

    return {
      hitHeight,
      hitLeft,
      hitTop,
      hitWidth,
      isSelectionTargetSelected,
      nodeType: node.type,
    };
  });

  if (!shellData) {
    return null;
  }

  const hitStyle =
    shellData.hitWidth >= 0
      ? {
          height: shellData.hitHeight,
          left: shellData.hitLeft,
          top: shellData.hitTop,
          width: shellData.hitWidth,
        }
      : DEFAULT_HIT_STYLE;

  return (
    <div
      className="pointer-events-none absolute"
      data-node-shell="true"
      style={SHELL_CONTAIN_STYLE}
    >
      <div
        className="canvas-node pointer-events-none absolute h-full w-full"
        data-node-id={nodeId}
        data-selected={shellData.isSelectionTargetSelected ? "true" : "false"}
        ref={(element) => {
          editor.nodes.registerElement(nodeId, element);
        }}
        style={NODE_ORIGIN_STYLE}
      >
        <CanvasNodeArtContent nodeId={nodeId} nodeType={shellData.nodeType} />
        <button
          className={cn(
            "pointer-events-auto absolute block h-full w-full appearance-none border-0 bg-transparent p-0",
            "canvas-cursor-default"
          )}
          data-canvas-context-node-id={nodeId}
          data-canvas-context-resolve="selection-target"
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
          style={hitStyle}
          type="button"
        />
      </div>
    </div>
  );
};

export const CanvasNode = memo(CanvasNodeComponent);
