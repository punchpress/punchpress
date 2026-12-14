import { type NodeDocument, ROOT_PARENT_ID } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import {
  selectToolFromShortcut,
  Tool,
  type ToolDeactivateOptions,
  type ToolKeyDownInfo,
  type ToolNodePointerDownInfo,
} from "../tool";

const focusNearestGroupAncestor = (editor: Editor, node: NodeDocument) => {
  let currentNode: NodeDocument | null = node;

  while (currentNode && currentNode.parentId !== ROOT_PARENT_ID) {
    const parentNode: NodeDocument | null = editor.nodes.get(
      currentNode.parentId
    );

    if (!parentNode) {
      return;
    }

    if (parentNode.type === "group") {
      editor.selection.setFocusedGroup(parentNode.id);
      return;
    }

    currentNode = parentNode;
  }
};

export class NodeTool extends Tool {
  onActivate() {
    if (
      this.editor.pathEditingNodeId ||
      this.editor.selection.ids.length !== 1
    ) {
      return false;
    }

    const targetNodeId = this.editor.getPathEditingEntryNodeId(
      this.editor.selection.id
    );

    if (!this.editor.canStartPathEditing(targetNodeId)) {
      return false;
    }

    return this.editor.startPathEditing(targetNodeId);
  }

  onDeactivate({ nextToolId = undefined }: ToolDeactivateOptions = {}) {
    if (nextToolId === "pen" || !this.editor.pathEditingNodeId) {
      return false;
    }

    return this.editor.stopPathEditing();
  }

  onNodePointerDown({ event, node }: ToolNodePointerDownInfo) {
    const targetNodeId = this.editor.getPathEditingEntryNodeId(node.id);
    const targetNode = this.editor.nodes.get(targetNodeId);

    if (!(targetNode && this.editor.canStartPathEditing(targetNode.id))) {
      return null;
    }

    event?.preventDefault?.();
    event?.stopPropagation?.();
    focusNearestGroupAncestor(this.editor, targetNode);
    this.editor.startPathEditing(targetNode.id);
    return null;
  }

  onKeyDown({ event, key }: ToolKeyDownInfo) {
    if (key === "escape") {
      this.editor.setActiveTool("pointer");
      return true;
    }

    return selectToolFromShortcut(this.editor, key, event);
  }
}
