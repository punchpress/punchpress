import type { NodeDocument, TextNodeDocument } from "@punchpress/punch-schema";
import type { TextEditingSelection } from "../document/state/store/editor-store-types";
import type { Editor } from "../editor";
import { DEFAULT_EDITABLE_FONT_FAMILY } from "../nodes/fonts/font-manager";
import type { OpenTypeFont } from "../nodes/fonts/opentype-types";
import {
  buildNodeCapabilityGeometry,
  getNodeFrameFromGeometry,
} from "../nodes/node-capabilities";
import type {
  NodeFrame,
  NodeRenderGeometry,
} from "../nodes/node-capabilities-types";
import { getNodeX } from "../nodes/text/model";
import { getTextCaretStops } from "../nodes/text/text-caret-stops";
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
  setEditingText as setEditorEditingText,
  startEditing as startEditorEditing,
} from "./editing/editing-actions";

export interface EditorTextEditingSlice {
  cancelEditing(): void;
  commitEditing(): void;
  readonly editingCaretStops: number[] | null;
  readonly editingFont: OpenTypeFont | null;
  readonly editingFontFamily: string;
  readonly editingFrame: NodeFrame | null;
  readonly editingNode: TextNodeDocument | null;
  readonly editingNodeId: string | null;
  readonly editingPreviewGeometry: NodeRenderGeometry | null;
  readonly editingPreviewNode: NodeDocument | null;
  readonly editingRenderFrame: NodeFrame | null;
  readonly editingSelection: TextEditingSelection;
  readonly editingText: string;
  finalizeEditing(): void;
  finishEditingIfNeeded(): void;
  getCharacterStyle(key: "baselineShift" | "kerning"): {
    enabled: boolean;
    value: number;
  };
  handleTextEditingKeyDown(
    event: Parameters<typeof handleCharacterAdjustmentKeyDown>[1]
  ): boolean;
  kern(amount: number): boolean;
  setCharacterStyle(key: "baselineShift" | "kerning", value: number): boolean;
  setEditingSelection(range: { end: number; start: number }): void;
  setEditingText(value: string): void;
  shiftBaseline(amount: number): boolean;
  startEditing(node: Parameters<typeof startEditorEditing>[1]): void;
}

export const editorTextEditingSlice: EditorTextEditingSlice & ThisType<Editor> =
  {
    get editingNodeId() {
      return this.getState().editingNodeId;
    },

    get editingNode() {
      const node = this.getNode(this.editingNodeId);
      return node?.type === "text" ? node : null;
    },

    get editingSelection() {
      return this.getState().editingSelection;
    },

    get editingText() {
      return this.getState().editingText;
    },

    get editingFont() {
      if (this.editingNode?.type !== "text") {
        return null;
      }

      return this.fonts.getLoadedFont(this.editingNode.font);
    },

    get editingFontFamily() {
      if (this.editingNode?.type !== "text") {
        return DEFAULT_EDITABLE_FONT_FAMILY;
      }

      return this.fonts.getEditableFontFamily(this.editingNode.font);
    },

    get editingPreviewNode() {
      if (!this.editingNode) {
        return null;
      }

      if (this.editingNode.type !== "text") {
        return this.editingNode;
      }

      return {
        ...this.editingNode,
        warp: { kind: "none" as const },
      };
    },

    get editingPreviewGeometry() {
      if (!(this.editingPreviewNode && this.editingFont)) {
        return null;
      }

      return buildNodeCapabilityGeometry(
        this.editingPreviewNode,
        this.editingFont
      );
    },

    get editingFrame() {
      if (!this.editingPreviewNode) {
        return null;
      }

      return getNodeFrameFromGeometry(
        this.editingPreviewNode,
        this.editingPreviewGeometry,
        "selection"
      );
    },

    get editingRenderFrame() {
      const geometry = this.editingPreviewGeometry;

      if (!(this.editingPreviewNode && geometry)) {
        return null;
      }

      return getNodeFrameFromGeometry(
        this.editingPreviewNode,
        geometry,
        "render"
      );
    },

    get editingCaretStops() {
      const node = this.editingPreviewNode;
      const frame = this.editingRenderFrame;
      if (!(node?.type === "text" && this.editingFont && frame?.bounds)) {
        return null;
      }
      const offset = getNodeX(node) - frame.bounds.minX;
      return getTextCaretStops(node, this.editingFont).map((stop) => {
        return stop + offset;
      });
    },

    startEditing(node) {
      startEditorEditing(this, node);
    },

    cancelEditing() {
      cancelEditorEditing(this);
    },

    commitEditing() {
      commitEditorEditing(this);
    },

    finalizeEditing() {
      finalizeEditorEditing(this);
    },

    finishEditingIfNeeded() {
      finishEditorEditingIfNeeded(this);
    },

    setEditingText(value) {
      setEditorEditingText(this, value);
    },

    setEditingSelection(range) {
      this.getState().setEditingSelection(range);
    },

    kern(amount) {
      return kernEditingCharacters(this, amount);
    },

    shiftBaseline(amount) {
      return shiftEditingBaseline(this, amount);
    },

    getCharacterStyle(key) {
      return getEditorCharacterStyle(this, key);
    },

    setCharacterStyle(key, value) {
      return setEditorCharacterStyle(this, key, value);
    },

    handleTextEditingKeyDown(event) {
      return handleCharacterAdjustmentKeyDown(this, event);
    },
  };
