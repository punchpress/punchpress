import {
  selectToolFromShortcut,
  Tool,
  type ToolKeyDownInfo,
  type ToolNodePointerDownInfo,
} from "../tool";

export class PointerTool extends Tool {
  onCanvasPointerDown() {
    this.editor.clearSelection();
  }

  onNodePointerDown({ event, node }: ToolNodePointerDownInfo) {
    if (event?.shiftKey) {
      this.editor.toggleSelection(node.id);
      return;
    }

    this.editor.ensureSelected(node.id);
  }

  onKeyDown({ event, key }: ToolKeyDownInfo) {
    if (key === "escape") {
      if (this.editor.focusedGroupId) {
        this.editor.exitGroupFocus();
        return true;
      }

      if (this.editor.selectedNodeIds.length > 0) {
        this.editor.clearSelection();
        return true;
      }

      return false;
    }

    return selectToolFromShortcut(this.editor, key, event);
  }
}
