import {
  selectToolFromShortcut,
  Tool,
  type ToolKeyDownInfo,
  type ToolNodePointerDownInfo,
} from "../tool";

export class PointerTool extends Tool {
  onCanvasPointerDown() {
    this.editor.selection.clear();
  }

  onNodePointerDown({ event, node }: ToolNodePointerDownInfo) {
    if (event?.shiftKey) {
      this.editor.selection.toggle(node.id);
      return;
    }

    this.editor.selection.ensure(node.id);
  }

  onKeyDown({ event, key }: ToolKeyDownInfo) {
    if (key === "escape") {
      if (this.editor.selection.focusedGroupId) {
        this.editor.selection.exitGroupFocus();
        return true;
      }

      if (this.editor.selection.ids.length > 0) {
        this.editor.selection.clear();
        return true;
      }

      return false;
    }

    return selectToolFromShortcut(this.editor, key, event);
  }
}
