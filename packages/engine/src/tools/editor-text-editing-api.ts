import type { NodeDocument, TextNodeDocument } from "@punchpress/punch-schema";
import type { TextEditingSelection } from "../document";
import type { Editor } from "../editor";
import {
  buildNodeCapabilityGeometry,
  DEFAULT_EDITABLE_FONT_FAMILY,
  getGraphemeEnds,
  getNodeFrameFromGeometry,
  getNodeX,
  getTextCaretStops,
  type NodeFrame,
  type NodeRenderGeometry,
  type OpenTypeFont,
} from "../nodes";
import {
  getCharacterStyle as getEditorCharacterStyle,
  handleCharacterAdjustmentKeyDown,
  kern as kernEditingCharacters,
  setCharacterStyle as setEditorCharacterStyle,
  shiftBaseline as shiftEditingBaseline,
} from "./editing/character-adjustments";
import {
  cancelEditing as cancelEditorEditing,
  commitEditing as commitEditorEditing,
  finalizeEditing as finalizeEditorEditing,
  finishEditingIfNeeded as finishEditorEditingIfNeeded,
  startEditing as startEditorEditing,
} from "./editing/editing-actions";
import {
  createTextInputHistory,
  type TextInputChange,
} from "./editing/text-input-history";

export interface EditorTextEditingApi {
  cancel(): void;
  caretAt(x: number): number | null;
  readonly caretStops: number[] | null;
  commit(): void;
  finalize(): void;
  finishIfNeeded(): void;
  readonly font: OpenTypeFont | null;
  readonly fontFamily: string;
  readonly frame: NodeFrame | null;
  getCharacterStyle(key: "baselineShift" | "kerning"): {
    enabled: boolean;
    value: number;
  };
  handleKeyDown(
    event: Parameters<typeof handleCharacterAdjustmentKeyDown>[1]
  ): boolean;
  kern(amount: number): boolean;
  readonly node: TextNodeDocument | null;
  readonly nodeId: string | null;
  readonly previewGeometry: NodeRenderGeometry | null;
  readonly previewNode: NodeDocument | null;
  readonly renderFrame: NodeFrame | null;
  readonly selection: TextEditingSelection;
  setCharacterStyle(key: "baselineShift" | "kerning", value: number): boolean;
  setSelection(range: { end: number; start: number }): void;
  setText(value: string, input?: TextInputChange): void;
  shiftBaseline(amount: number): boolean;
  start(node: Parameters<typeof startEditorEditing>[1]): void;
  readonly text: string;
}

export const createEditorTextEditingApi = (
  editor: Editor
): EditorTextEditingApi => {
  const inputHistory = createTextInputHistory();
  const api: EditorTextEditingApi = {
    get nodeId() {
      return editor.getState().editingNodeId;
    },

    get node() {
      const node = editor.nodes.get(api.nodeId);
      return node?.type === "text" ? node : null;
    },

    get selection() {
      return editor.getState().editingSelection;
    },

    get text() {
      return editor.getState().editingText;
    },

    get font() {
      if (api.node?.type !== "text") {
        return null;
      }

      return editor.fonts.getLoadedFont(api.node.font);
    },

    get fontFamily() {
      if (api.node?.type !== "text") {
        return DEFAULT_EDITABLE_FONT_FAMILY;
      }

      return editor.fonts.getEditableFontFamily(api.node.font);
    },

    get previewNode() {
      if (!api.node) {
        return null;
      }

      if (api.node.type !== "text") {
        return api.node;
      }

      return {
        ...api.node,
        warp: { kind: "none" as const },
      };
    },

    get previewGeometry() {
      if (!(api.previewNode && api.font)) {
        return null;
      }

      return buildNodeCapabilityGeometry(api.previewNode, api.font);
    },

    get frame() {
      if (!api.previewNode) {
        return null;
      }

      return getNodeFrameFromGeometry(
        api.previewNode,
        api.previewGeometry,
        "selection"
      );
    },

    get renderFrame() {
      const geometry = api.previewGeometry;

      if (!(api.previewNode && geometry)) {
        return null;
      }

      return getNodeFrameFromGeometry(api.previewNode, geometry, "render");
    },

    caretAt(x) {
      const stops = api.caretStops;
      if (!stops?.length) return null;
      let closest = 0;
      for (const gap of getGraphemeEnds(api.text)) {
        if (
          gap < stops.length &&
          Math.abs(stops[gap]! - x) < Math.abs(stops[closest]! - x)
        )
          closest = gap;
      }
      return closest;
    },

    get caretStops() {
      const node = api.previewNode;
      const frame = api.renderFrame;
      if (!(node?.type === "text" && api.font && frame?.bounds)) {
        return null;
      }
      const offset = getNodeX(node) - frame.bounds.minX;
      return getTextCaretStops(node, api.font).map((stop) => {
        return stop + offset;
      });
    },

    start(node) {
      inputHistory.clear();
      startEditorEditing(editor, node);
    },

    cancel() {
      inputHistory.clear();
      cancelEditorEditing(editor);
    },

    commit() {
      commitEditorEditing(editor);
    },

    finalize() {
      inputHistory.clear();
      finalizeEditorEditing(editor);
    },

    finishIfNeeded() {
      finishEditorEditingIfNeeded(editor);
    },

    setText(value, input) {
      const styles = inputHistory.change(
        { text: api.text, styles: api.node?.characterStyles },
        value,
        api.selection.start,
        input
      );
      editor.getState().setEditingText(value, styles);
    },

    setSelection(range) {
      editor.getState().setEditingSelection(range);
    },

    kern(amount) {
      return kernEditingCharacters(editor, amount);
    },

    shiftBaseline(amount) {
      return shiftEditingBaseline(editor, amount);
    },

    getCharacterStyle(key) {
      return getEditorCharacterStyle(editor, key);
    },

    setCharacterStyle(key, value) {
      return setEditorCharacterStyle(editor, key, value);
    },

    handleKeyDown(event) {
      return handleCharacterAdjustmentKeyDown(editor, event);
    },
  };

  return api;
};
