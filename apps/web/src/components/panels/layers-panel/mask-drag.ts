import type { Editor } from "@punchpress/engine";
import type { DragEvent } from "react";
const MIME = "application/x-punch-mask";
export const maskDrag = (nodeId: string, part: "mask" | "vectorMask") => ({
  draggable: true,
  title: "Click for mask controls · Drag to move · Option-drag to copy",
  onDragStart(event: DragEvent) {
    event.stopPropagation();
    event.dataTransfer.effectAllowed = "copyMove";
    event.dataTransfer.setData(MIME, JSON.stringify([nodeId, part]));
  },
});
export const maskDrop = (editor: Editor, nodeId: string) => ({
  onDragOver(event: DragEvent) {
    if (!event.dataTransfer.types.includes(MIME)) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = event.altKey ? "copy" : "move";
  },
  onDrop(event: DragEvent) {
    const data = event.dataTransfer.getData(MIME);
    if (!data) return;
    event.preventDefault();
    event.stopPropagation();
    const payload = readMaskDrag(data);
    if (!payload) return;
    const [from, part] = payload;
    if (part === "mask" || part === "vectorMask")
      editor.appearance.masks.transfer(from, nodeId, part, event.altKey);
  },
});
const readMaskDrag = (data: string) => {
  try {
    const value: unknown = JSON.parse(data);
    if (
      Array.isArray(value) &&
      typeof value[0] === "string" &&
      typeof value[1] === "string"
    )
      return [value[0], value[1]];
  } catch {
    return null;
  }
  return null;
};
