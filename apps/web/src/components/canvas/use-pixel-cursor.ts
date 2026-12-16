import { useState } from "react";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorSurfaceValue } from "@/editor-react/use-editor-surface-value";
import { useTargetEvent } from "@/platform/use-target-event";
import { getCanvasClientPoint } from "./canvas-client-point";
import {
  getCanvasRotateCursor,
  getCanvasScaleCursor,
} from "./canvas-cursor-assets";

export const usePixelCursor = (host: HTMLDivElement | null) => {
  const editor = useEditor();
  const [grip, setGrip] = useState(-1);
  const state = useEditorSurfaceValue((e, s) => ({
    sampling: e.pixelSelection.paint.sampling,
    bucket: s.activeTool === "bucket",
    move: s.activeTool === "pointer" && e.pixelSelection.isActive,
    points: e.pixelSelection.edit.overlay,
    panning: s.spacePressed,
  }));
  useTargetEvent(
    host,
    "pointermove",
    (event) => {
      if (state.points || state.move)
        setGrip(
          editor.pixelSelection.edit.hit(
            getCanvasClientPoint(editor, event.clientX, event.clientY)
          )
        );
    },
    true
  );
  if (state.panning) return;
  if (state.points) {
    if (grip === 8) return "crosshair";
    if (grip === 9) return "move";
    if (grip < 0 || grip === 10) return getCanvasRotateCursor();
    const [a, b] = state.points;
    return getCanvasScaleCursor(
      (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI +
        [270, 0, 90, 180, 315, 45, 135, 225][grip]
    );
  }
  if (state.sampling)
    return "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24'%3E%3Cpath d='M2 21L3 16L13 6L17 10L7 20Z M12 6L17 1Q20 -1 23 4L17 11Z' fill='black' stroke='white' stroke-width='1.5'/%3E%3C/svg%3E\") 2 21,crosshair";
  if (state.bucket) return "crosshair";
  if (state.move && grip === 9) return "move";
};
