import type { Editor } from "../editor";
import type { RasterPoint } from "../raster/contracts";

/**
 * Ctrl+Option drag on the canvas (Photoshop's brush-resize gesture). The
 * brush stays centered on the press point while its edge follows the
 * pointer horizontally; nothing is painted. Cancel restores the start size.
 */
export const startBrushResizeSession = (
  editor: Editor,
  toolId: "brush" | "eraser",
  anchor: RasterPoint
) => {
  const startSize = editor.getBrushToolSettings(toolId)?.size ?? 1;
  const resizeTo = (point: RasterPoint) => {
    editor.setBrushSettings(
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
      editor.setBrushSettings({ size: startSize }, toolId);
      finish();
    },
    complete: ({ point }: { point: RasterPoint }) => {
      resizeTo(point);
      finish();
    },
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
