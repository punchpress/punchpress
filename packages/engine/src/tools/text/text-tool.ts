import {
  selectToolFromShortcut,
  Tool,
  type ToolCanvasPointerDownInfo,
  type ToolKeyDownInfo,
  type ToolNodePointerDownInfo,
} from "../tool";

export class TextTool extends Tool {
  onCanvasPointerDown({ point }: ToolCanvasPointerDownInfo) {
    if (this.editor.editingNodeId) {
      this.editor.finalizeEditing();
      return;
    }

    this.editor.nodes.addText(point);
  }

  onNodePointerDown({ node, ...info }: ToolNodePointerDownInfo) {
    if (node?.type !== "text") {
      return super.onNodePointerDown({ node, ...info });
    }

    this.editor.startEditing(node);
  }

  onKeyDown({ event, key }: ToolKeyDownInfo) {
    if (key === "escape") {
      this.editor.setActiveTool("pointer");
      return true;
    }

    return selectToolFromShortcut(this.editor, key, event);
  }
}
