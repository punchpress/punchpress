import type { Editor } from "../../editor";
import type { Tool } from "../../tools";
import type { RasterPoint } from "../contracts";
import { ColorRangeSession } from "./color-range-session";
import { contoursToSvgPath, traceMaskContours } from "./contour";
import { combineMasks, masksEqual, type SelectionMask } from "./mask";
import { PixelSelectionQuickMask } from "./pixel-selection-quick-mask";
import {
  EMPTY_PIXEL_SELECTION_STATE,
  type PixelSelection,
  type PixelSelectionCommitOptions,
  type PixelSelectionOverlay,
  type PixelSelectionPreview,
  type PixelSelectionState,
} from "./pixel-selection-state";
import { PixelSelectionTransform } from "./pixel-selection-transform";
import {
  getPlaneToSurfaceMatrix,
  getPlaneToWorldMatrix,
  resolveSelectionPlane,
  resolveSelectionPlaneAtPoint,
  type SelectionPlane,
} from "./plane";
import { isPixelSelectionTool } from "./selection-tool-settings";

export class PixelSelectionCore {
  readonly colorRange: ColorRangeSession;
  private readonly contourPaths = new WeakMap<PixelSelection, string>();
  protected readonly editor: Editor;
  protected preview: PixelSelectionPreview | null = null;
  private revision = 0;
  protected state: PixelSelectionState = EMPTY_PIXEL_SELECTION_STATE;
  readonly quickMask: PixelSelectionQuickMask;
  readonly transform: PixelSelectionTransform;

  constructor(editor: Editor, colorRangeSampler: Tool | null = null) {
    this.editor = editor;
    this.colorRange = new ColorRangeSession(editor, colorRangeSampler);
    this.quickMask = new PixelSelectionQuickMask(editor);
    this.transform = new PixelSelectionTransform(editor);
    editor.sessionStore.subscribe((next, previous) => {
      if (next.nodes !== previous.nodes) {
        this.dropOrphans();
      }
    });
  }

  get current() {
    return this.state.current;
  }

  get previous() {
    const { previous } = this.state;

    return previous && this.fitsPlane(previous) ? previous : null;
  }

  get isQuickMask() {
    return this.state.quickMask;
  }

  toggleQuickMask() {
    const quickMask = !this.state.quickMask;

    this.editor.raster.cancelStroke();
    this.transform.commit();
    return this.commit(
      { ...this.state, quickMask },
      quickMask ? "quick mask" : "exit quick mask"
    );
  }

  getStrokeSelection(nodeId: string) {
    const mask = this.state.quickMask ? null : this.getMask();
    const plane = mask ? this.getPlane() : null;
    const planeToSurface = plane
      ? getPlaneToSurfaceMatrix(this.editor, plane, nodeId)
      : null;

    return mask && planeToSurface ? { mask, planeToSurface } : null;
  }

  get capturesCanvasPresses() {
    return Boolean(
      this.transform.session ||
      this.colorRange.state ||
      isPixelSelectionTool(this.editor.tools.active)
    );
  }

  get isModal() {
    return Boolean(
      this.editor.raster.cropSession ||
      this.colorRange.state ||
      this.transform.session
    );
  }

  get isActive() {
    return Boolean(this.getMask());
  }

  getMask(): SelectionMask | null {
    const { current } = this.state;
    const activePlane = resolveSelectionPlane(this.editor);

    if (
      !(current && this.fitsPlane(current)) ||
      (activePlane && activePlane.id !== current.planeId)
    ) {
      return null;
    }

    return current.mask;
  }

  getPlane(): SelectionPlane | null {
    const planeId = this.getMask() ? this.state.current?.planeId : null;

    return planeId
      ? resolveSelectionPlane(this.editor, planeId)
      : resolveSelectionPlane(this.editor);
  }

  getGesturePlane(point: RasterPoint): SelectionPlane | null {
    return this.getPlane() || resolveSelectionPlaneAtPoint(this.editor, point);
  }

  getContourPath(): string | null {
    const current = this.getMask() ? this.state.current : null;

    if (!current) {
      return null;
    }

    let path = this.contourPaths.get(current);

    if (path === undefined) {
      path = contoursToSvgPath(traceMaskContours(current.mask));
      this.contourPaths.set(current, path);
    }

    return path;
  }

  getOverlay(): PixelSelectionOverlay | null {
    const planeId = this.preview?.planeId ?? this.getPlane()?.id;
    const plane = planeId ? resolveSelectionPlane(this.editor, planeId) : null;
    const planeMatrix = plane
      ? getPlaneToWorldMatrix(this.editor, plane)
      : null;
    const planeToWorld =
      plane && planeMatrix
        ? this.transform.applyTo(plane.id, planeMatrix)
        : null;
    const antsPath = this.state.quickMask ? null : this.getContourPath();
    const previewPath =
      this.preview?.kind === "outline" ? this.preview.path : null;

    if (!(planeToWorld && (antsPath || previewPath))) {
      return null;
    }

    return {
      antsOffset:
        this.preview?.kind === "move" ? this.preview.offset : { x: 0, y: 0 },
      antsPath,
      planeToWorld,
      previewPath,
    };
  }

  setPreview(preview: PixelSelectionPreview | null) {
    this.preview = preview;
    this.editor.selection.preview.notifyInteractionChanged();
  }

  subscribe(listener: () => void) {
    return this.editor.selection.preview.subscribeInteraction(listener);
  }

  set(mask: SelectionMask | null, options: PixelSelectionCommitOptions = {}) {
    const planeId = options.planeId ?? this.getPlane()?.id;

    if (!planeId) {
      return false;
    }

    const { current } = this.state;
    const base =
      current?.planeId === planeId &&
      (!mask ||
        (current.mask.planeWidth === mask.planeWidth &&
          current.mask.planeHeight === mask.planeHeight))
        ? current.mask
        : null;
    const combined = combineMasks(base, mask, options.mode ?? "replace");

    if (masksEqual(combined, base) && (combined || !current)) {
      return false;
    }

    return this.commit(
      {
        ...this.state,
        current: combined ? this.toSelection(planeId, combined) : null,
        previous: combined
          ? this.state.previous
          : (current ?? this.state.previous),
      },
      options.historyName ?? "pixel selection"
    );
  }

  deselectInStep(reselect?: SelectionMask | null) {
    const before = this.state;
    const previous =
      before.current && reselect !== undefined
        ? reselect && this.toSelection(before.current.planeId, reselect)
        : before.current;
    const after = before.current
      ? { ...before, current: null, previous }
      : before;

    this.apply(after);
    return { redo: () => this.apply(after), undo: () => this.apply(before) };
  }

  reset() {
    this.colorRange.close();
    this.state = EMPTY_PIXEL_SELECTION_STATE;
    this.preview = null;
    this.transform.cancel();
    this.quickMask.reset();
    this.editor.selection.preview.notifyInteractionChanged();
  }

  protected fitsPlane(selection: PixelSelection) {
    const plane = resolveSelectionPlane(this.editor, selection.planeId);

    return (
      plane?.id === selection.planeId &&
      plane.width === selection.mask.planeWidth &&
      plane.height === selection.mask.planeHeight
    );
  }

  protected toSelection(planeId: string, mask: SelectionMask): PixelSelection {
    this.revision += 1;
    return { mask, planeId, revision: this.revision };
  }

  protected commit(next: PixelSelectionState, historyName: string) {
    const before = this.state;
    const mark = this.editor.history.mark(historyName);

    this.apply(next);
    this.editor.history.commit(mark, {
      redo: () => this.apply(next),
      session: true,
      undo: () => this.apply(before),
    });
    return true;
  }

  protected apply(state: PixelSelectionState) {
    this.state = state;
    this.transform.sync();

    if (!state.quickMask) {
      this.quickMask.reset();
    }
    this.editor.selection.preview.notifyInteractionChanged();
  }

  private dropOrphans() {
    const { current, previous } = this.state;
    const exists = (selection: PixelSelection | null) =>
      Boolean(selection && this.editor.nodes.get(selection.planeId));

    if ((current && !exists(current)) || (previous && !exists(previous))) {
      this.apply({
        ...this.state,
        current: exists(current) ? current : null,
        previous: exists(previous) ? previous : null,
      });
    }
  }
}
