import type { Editor } from "@punchpress/engine";
import type { PointerEvent } from "react";
import { shouldIgnoreCanvasPointerTarget } from "../canvas-pointer-helpers";
import { isCanvasOverview } from "./canvas-surface-mode";

export const hoverOverviewNode = (
  editor: Editor,
  event: PointerEvent<HTMLDivElement>,
  point: { x: number; y: number }
) => {
  if (
    event.buttons ||
    editor.tools.active !== "pointer" ||
    editor.getState().spacePressed ||
    !isCanvasOverview(editor) ||
    shouldIgnoreCanvasPointerTarget(event, "pointer")
  )
    return;

  for (const id of editor.nodes.getSpatialIndex().queryPoint(point)) {
    if (editor.nodes.isArtboard(id)) continue;
    const hit = editor.selection.getNodeIdAtPoint(point);
    if (hit)
      editor.selection.setHoveredNode(
        editor.nodes.getSelectionTargetId(hit) ?? hit
      );
    return;
  }
};
