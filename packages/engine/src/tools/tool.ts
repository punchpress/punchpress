import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import type { Point } from "../nodes/primitives/geometry-types";

const TOOL_SHORTCUTS: Record<string, string> = {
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
const TOOL_FAMILIES: Record<string, readonly string[]> = {
  w: ["quickSelection", "magicWand"],
};

const SHAPE_SHORTCUTS: Record<string, "ellipse" | "polygon" | "star"> = {
  o: "ellipse",
  r: "polygon",
  s: "star",
};

export interface ToolPointerEventLike {
  altKey?: boolean;
  button?: number;
  clientX?: number;
  clientY?: number;
  ctrlKey?: boolean;
  metaKey?: boolean;
  pointerId?: number;
  pointerType?: string;
  pressure?: number;
  preventDefault?: () => void;
  shiftKey?: boolean;
  stopPropagation?: () => void;
}

export interface ToolKeyEventLike {
  altKey?: boolean;
  code?: string;
  ctrlKey?: boolean;
  key?: string;
  metaKey?: boolean;
  preventDefault?: () => void;
  shiftKey?: boolean;
  stopPropagation?: () => void;
}

export interface ToolKeyDownInfo {
  event?: ToolKeyEventLike;
  key: string;
}

export interface ToolPointerTarget {
  node: NodeDocument;
  nodeId: string;
  type: "node";
}

export interface ToolCanvasPointerDownInfo {
  event?: ToolPointerEventLike;
  node?: NodeDocument;
  point: Point;
  target?: ToolPointerTarget;
}

export interface ToolCanvasPointerMoveInfo {
  event?: ToolPointerEventLike;
  point: Point;
}

export interface ToolNodePointerDownInfo {
  event?: ToolPointerEventLike;
  node: NodeDocument;
  point?: Point;
}

export interface ToolDeactivateOptions {
  nextToolId?: string;
}

export const selectToolFromShortcut = (
  editor: Editor,
  key: string,
  event?: ToolKeyEventLike
) => {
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

export class Tool {
  readonly editor: Editor;

  constructor(editor: Editor) {
    this.editor = editor;
  }

  getPreviewState(): unknown {
    return null;
  }

  getHoverState(): unknown {
    return null;
  }

  hasActiveSession() {
    return false;
  }

  onCanvasPointerDown(_event: ToolCanvasPointerDownInfo): unknown {
    return null;
  }

  onCanvasPointerLeave() {
    return false;
  }

  onCanvasPointerMove(_event: ToolCanvasPointerMoveInfo) {
    return false;
  }

  onActivate(_options?: { previousToolId?: string }) {
    return false;
  }

  onDeactivate(_options?: ToolDeactivateOptions) {
    return false;
  }

  onPathEditingStopped() {
    return false;
  }

  onHistoryChanged(_direction?: "redo" | "undo") {
    return false;
  }

  onNodePointerDown({
    node,
    point,
    ...info
  }: ToolNodePointerDownInfo): unknown {
    return this.onCanvasPointerDown({
      ...info,
      node,
      point: point ?? { x: 0, y: 0 },
      target: {
        node,
        nodeId: node.id,
        type: "node",
      },
    });
  }

  onKeyDown(_event: ToolKeyDownInfo) {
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
  getShortcuts(): Record<string, (event?: ToolKeyEventLike) => void> {
    return {};
  }
}
