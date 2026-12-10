const TOOL_SHORTCUTS = {
  a: "node",
  b: "brush",
  c: "comment",
  e: "eraser",
  h: "hand",
  l: "lasso",
  m: "marquee",
  p: "pen",
  t: "text",
  v: "pointer",
  w: "quickSelection",
};

// Letters shared by several tools: the letter keeps whichever is active,
// and Shift+letter cycles through them.
const TOOL_FAMILIES = {
  w: ["quickSelection", "magicWand"],
};

const SHAPE_SHORTCUTS = {
  o: "ellipse",
  r: "polygon",
  s: "star",
};

export const selectToolFromShortcut = (editor, key, event) => {
  if (event?.metaKey || event?.ctrlKey || event?.altKey) {
    return false;
  }

  const nextShapeKind = SHAPE_SHORTCUTS[key];
  if (nextShapeKind) {
    editor.setNextShapeKind(nextShapeKind);
    editor.setActiveTool("shape");
    return true;
  }

  const nextTool = TOOL_FAMILIES[key]?.includes(editor.activeTool)
    ? editor.activeTool
    : TOOL_SHORTCUTS[key];
  if (!nextTool) {
    return false;
  }

  // Shift on the active tool's letter cycles its variants (Shift+M: rect /
  // ellipse marquee), as in Photoshop.
  if (event?.shiftKey && editor.activeTool === nextTool) {
    return editor.currentTool.cycleVariant();
  }

  editor.setActiveTool(nextTool);
  return true;
};

export interface Tool {
  editor: any;
}

export class Tool {
  constructor(editor) {
    this.editor = editor;
  }

  getPreviewState() {
    return null;
  }

  getHoverState() {
    return null;
  }

  hasActiveSession() {
    return false;
  }

  onCanvasPointerDown(_event?) {
    return null;
  }

  onCanvasPointerLeave() {
    return false;
  }

  onCanvasPointerMove(_event?) {
    return false;
  }

  onActivate() {
    return false;
  }

  onDeactivate() {
    return false;
  }

  onPathEditingStopped() {
    return false;
  }

  onHistoryChanged() {
    return false;
  }

  onNodePointerDown({ node, ...info }: any) {
    return this.onCanvasPointerDown({
      ...info,
      node,
      target: {
        node,
        nodeId: node.id,
        type: "node",
      },
    });
  }

  onKeyDown(_event?) {
    return false;
  }

  /** Switches to the tool's next variant; false when it has none. */
  cycleVariant() {
    return false;
  }

  /**
   * Unmodified keys this tool owns while active, keyed by `KeyboardEvent.code`.
   * They run before canvas-wide shortcuts, so a tool can reuse a key such as
   * `[` that means something else for the selection.
   */
  getShortcuts(): Record<string, (event?: KeyboardEvent) => void> {
    return {};
  }
}
