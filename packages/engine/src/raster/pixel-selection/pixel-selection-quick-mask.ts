import type { Editor } from "../../editor";
import type { SelectionMask } from "./mask";
import { getPlaneToWorldMatrix, resolveSelectionPlane } from "./plane";
import type { QuickMaskBuffer } from "./quick-mask-paint";

export type QuickMaskStroke = {
  readonly buffer: QuickMaskBuffer;
  readonly planeId: string;
  result?: SelectionMask | null;
};

export class PixelSelectionQuickMask {
  private readonly editor: Editor;
  private stroke: QuickMaskStroke | null = null;

  constructor(editor: Editor) {
    this.editor = editor;
  }

  setStroke(stroke: QuickMaskStroke | null) {
    this.stroke = stroke;
    this.editor.selection.preview.notifyInteractionChanged();
  }

  getOverlay() {
    const selection = this.editor.pixelSelection;

    if (!selection.isQuickMask) {
      return null;
    }

    const painting = this.stroke && this.stroke.result === undefined;
    const plane = painting
      ? resolveSelectionPlane(this.editor, this.stroke?.planeId)
      : selection.getPlane();
    const planeToWorld = plane
      ? getPlaneToWorldMatrix(this.editor, plane)
      : null;

    if (!(plane && planeToWorld)) {
      return null;
    }

    const mask: SelectionMask | null = painting
      ? (this.stroke?.buffer.mask ?? null)
      : selection.getMask();

    return {
      height: plane.height,
      mask:
        mask?.planeWidth === plane.width && mask.planeHeight === plane.height
          ? mask
          : null,
      planeId: plane.id,
      planeToWorld,
      stroke: this.stroke,
      width: plane.width,
    };
  }

  takeDirty() {
    const dirty = this.stroke?.buffer.dirty ?? null;

    if (this.stroke) {
      this.stroke.buffer.dirty = null;
    }

    return dirty;
  }

  isPainting(stroke: QuickMaskStroke) {
    return this.stroke === stroke && this.editor.pixelSelection.isQuickMask;
  }

  reset() {
    this.stroke = null;
  }
}
