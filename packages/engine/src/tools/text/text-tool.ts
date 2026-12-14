import {
  selectToolFromShortcut,
  Tool,
  type ToolCanvasPointerDownInfo,
  type ToolKeyDownInfo,
  type ToolNodePointerDownInfo,
} from "../tool";

export class TextTool extends Tool {
  onCanvasPointerDown({ point }: ToolCanvasPointerDownInfo) {
    if (this.editor.tools.textEditing.nodeId) {
      this.editor.tools.textEditing.finalize();
      return;
    }

    this.editor.nodes.addText(point);
  }

  onNodePointerDown({ node, ...info }: ToolNodePointerDownInfo) {
    if (node?.type !== "text") {
      return super.onNodePointerDown({ node, ...info });
    }

    this.editor.tools.textEditing.start(node);
  }

  onKeyDown({ event, key }: ToolKeyDownInfo) {
    if (key === "escape") {
      this.editor.tools.setActive("pointer");
      return true;
    }

    return selectToolFromShortcut(this.editor, key, event);
  }
}
