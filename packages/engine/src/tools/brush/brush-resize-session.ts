import type { Editor } from "../../editor";
import type { RasterPoint } from "../../raster";

export const startBrushResizeSession = (
  editor: Editor,
  toolId: "brush" | "eraser",
  anchor: RasterPoint
) => {
  const startSize = editor.tools.getBrushSettings(toolId)?.size ?? 1;
  const resizeTo = (point: RasterPoint) => {
    editor.tools.setBrushSettings(
      { size: Math.max(1, startSize + (point.x - anchor.x) * 2) },
      toolId
    );
  };
  const finish = () => {
    editor.getState().setBrushResizeAnchor(null);
  };

  editor.getState().setBrushResizeAnchor({ x: anchor.x, y: anchor.y });

  return {
    cancel: () => {
      editor.tools.setBrushSettings({ size: startSize }, toolId);
      finish();
    },
    complete: ({ point }: { point: RasterPoint }) => {
      resizeTo(point);
      finish();
    },
    // WARNING: macOS treats Ctrl-click as a right-click, so without this the context menu opens mid-drag (2026-12).
    suppressContextMenu: true,
    update: ({ point }: { point: RasterPoint }) => resizeTo(point),
  };
};

export const isBrushResizeGesture = (
  event:
    | { altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean }
    | null
    | undefined
) => {
  return Boolean(event?.ctrlKey && event?.altKey && !event?.metaKey);
};
