import type { Editor, RasterCropRect } from "@punchpress/engine";
import type { ImageNodeDocument } from "@punchpress/punch-schema";
import type { PointerEvent as ReactPointerEvent } from "react";
import { round } from "@/lib/math";
import type { useEditor } from "../../../editor-react/use-editor";
import { getCanvasClientPoint } from "../canvas-client-point";

export type CropHandle =
  | "move"
  | "n"
  | "ne"
  | "e"
  | "se"
  | "s"
  | "sw"
  | "w"
  | "nw";

export const CORNER_HANDLE_BORDER_CLASSES = {
  ne: "border-t-2 border-r-2",
  nw: "border-t-2 border-l-2",
  se: "border-b-2 border-r-2",
  sw: "border-b-2 border-l-2",
} as const;

export const HANDLE_POSITIONS: Array<{
  handle: Exclude<CropHandle, "move">;
  left: (rect: RasterCropRect) => number;
  top: (rect: RasterCropRect) => number;
}> = [
  { handle: "nw", left: (rect) => rect.x, top: (rect) => rect.y },
  {
    handle: "n",
    left: (rect) => rect.x + rect.width / 2,
    top: (rect) => rect.y,
  },
  {
    handle: "ne",
    left: (rect) => rect.x + rect.width,
    top: (rect) => rect.y,
  },
  {
    handle: "e",
    left: (rect) => rect.x + rect.width,
    top: (rect) => rect.y + rect.height / 2,
  },
  {
    handle: "se",
    left: (rect) => rect.x + rect.width,
    top: (rect) => rect.y + rect.height,
  },
  {
    handle: "s",
    left: (rect) => rect.x + rect.width / 2,
    top: (rect) => rect.y + rect.height,
  },
  {
    handle: "sw",
    left: (rect) => rect.x,
    top: (rect) => rect.y + rect.height,
  },
  {
    handle: "w",
    left: (rect) => rect.x,
    top: (rect) => rect.y + rect.height / 2,
  },
];

const getImageBounds = (node: ImageNodeDocument) => ({
  height: node.height,
  maxX: node.width,
  maxY: node.height,
  minX: 0,
  minY: 0,
  width: node.width,
});

const getCropRectForDrag = (
  rect: RasterCropRect,
  handle: CropHandle,
  delta: { x: number; y: number }
) => {
  if (handle === "move") {
    return {
      ...rect,
      x: rect.x + delta.x,
      y: rect.y + delta.y,
    };
  }

  const right = rect.x + rect.width;
  const bottom = rect.y + rect.height;
  const changesLeft = handle.includes("w");
  const changesRight = handle.includes("e");
  const changesTop = handle.includes("n");
  const changesBottom = handle.includes("s");
  const x = changesLeft ? Math.min(rect.x + delta.x, right - 1) : rect.x;
  const y = changesTop ? Math.min(rect.y + delta.y, bottom - 1) : rect.y;
  const nextRight = changesRight
    ? Math.max(right + delta.x, rect.x + 1)
    : right;
  const nextBottom = changesBottom
    ? Math.max(bottom + delta.y, rect.y + 1)
    : bottom;

  return {
    height: nextBottom - y,
    width: nextRight - x,
    x,
    y,
  };
};

export const startCropDrag = ({
  editor,
  event,
  handle,
  node,
  rect,
}: {
  editor: ReturnType<typeof useEditor>;
  event: ReactPointerEvent;
  handle: CropHandle;
  node: ImageNodeDocument;
  rect: RasterCropRect;
}) => {
  if (event.button !== 0) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  const startWorld = getCanvasClientPoint(editor, event.clientX, event.clientY);
  const startLocal = editor.nodes.getLocalPoint(
    node,
    getImageBounds(node),
    startWorld
  );

  const handlePointerMove = (moveEvent: PointerEvent) => {
    const world = getCanvasClientPoint(
      editor,
      moveEvent.clientX,
      moveEvent.clientY
    );
    const local = editor.nodes.getLocalPoint(node, getImageBounds(node), world);

    editor.raster.updateCrop(
      getCropRectForDrag(rect, handle, {
        x: round(local.x - startLocal.x, 0),
        y: round(local.y - startLocal.y, 0),
      })
    );
  };
  const cleanup = () => {
    window.removeEventListener("pointermove", handlePointerMove);
    window.removeEventListener("pointercancel", cleanup);
    window.removeEventListener("pointerup", cleanup);
  };

  window.addEventListener("pointermove", handlePointerMove);
  window.addEventListener("pointercancel", cleanup);
  window.addEventListener("pointerup", cleanup);
};

export const getCropPreviewFrame = (
  editor: Editor,
  node: ImageNodeDocument
) => ({
  bounds: {
    height: node.height,
    maxX: node.transform.x + node.width,
    maxY: node.transform.y + node.height,
    minX: node.transform.x,
    minY: node.transform.y,
    width: node.width,
  },
  transform: editor.nodes.getCssTransform(node),
});
