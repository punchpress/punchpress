import type { Editor } from "../editor";
import type { SelectionMask } from "../pixel-selection/mask";
import {
  getPlaneToWorldMatrix,
  resolveSelectionPlane,
} from "../pixel-selection/plane";
import type { QuickMaskBuffer } from "../pixel-selection/quick-mask-paint";

/** A Quick Mask brush stroke; `result` is set once it commits. */
export type QuickMaskStroke = {
  readonly buffer: QuickMaskBuffer;
  readonly planeId: string;
  result?: SelectionMask | null;
};

/**
 * `editor.pixelSelection.quickMask`: the live Quick Mask view. Strokes paint
 * a plane-sized buffer; the overlay redraws only what changed.
 */
export class PixelSelectionQuickMask {
  private readonly editor: Editor;
  private stroke: QuickMaskStroke | null = null;

  constructor(editor: Editor) {
    this.editor = editor;
  }

  setStroke(stroke: QuickMaskStroke | null) {
    this.stroke = stroke;
    this.editor.notifyInteractionPreviewChanged();
  }

  /** What the tint shows: the stroke in flight, else the selection. */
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

  /** The plane px the stroke changed since the last call. */
  takeDirty() {
    const dirty = this.stroke?.buffer.dirty ?? null;

    if (this.stroke) {
      this.stroke.buffer.dirty = null;
    }

    return dirty;
  }

  /** False once Quick Mask exits or another stroke replaces `stroke`. */
  isPainting(stroke: QuickMaskStroke) {
    return this.stroke === stroke && this.editor.pixelSelection.isQuickMask;
  }

  reset() {
    this.stroke = null;
  }
}
