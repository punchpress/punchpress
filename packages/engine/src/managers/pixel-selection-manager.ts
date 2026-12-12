import type { Editor } from "../editor";
import { getLayerMaskSelection } from "../masks/mask-selection";
import {
  deleteSelectionChannel,
  getNextChannelName,
  getSelectionChannels,
  type LoadSelectionOptions,
  loadSelection,
  saveSelection,
} from "../pixel-selection/channels";
import { ColorRangeSession } from "../pixel-selection/color-range-session";
import {
  canRunPixelSelectionCommand,
  type PixelSelectionCommandId,
  type PixelSelectionDialogId,
  runPixelSelectionCommand,
} from "../pixel-selection/commands";
import {
  contoursToSvgPath,
  traceMaskContours,
} from "../pixel-selection/contour";
import { cropToSelection } from "../pixel-selection/crop-to-selection";
import { featherMask } from "../pixel-selection/feather";
import {
  type ApplyEditOptions,
  applyEdit,
  exportMask,
  exportPlaneImage,
  requestEdit,
} from "../pixel-selection/generative-edit";
import {
  combineMasks,
  createFullMask,
  invertMask,
  masksEqual,
  type SelectionMask,
  type SelectionMode,
  translateMask,
} from "../pixel-selection/mask";
import {
  type ContractOptions,
  type ModifyCommand,
  modifyMask,
} from "../pixel-selection/modify";
import {
  copyPixels,
  createLayerFromSelection,
  cutPixels,
} from "../pixel-selection/pixel-layers";
import {
  clearSelectedPixels,
  type FillOptions,
  fillSelection,
} from "../pixel-selection/pixel-operations";
import {
  EMPTY_PIXEL_SELECTION_STATE,
  type PixelSelection,
  type PixelSelectionCommitOptions,
  type PixelSelectionOverlay,
  type PixelSelectionPreview,
  type PixelSelectionShapeOptions,
  type PixelSelectionState,
} from "../pixel-selection/pixel-selection-state";
import { resolvePixelTarget } from "../pixel-selection/pixel-target";
import {
  getPlaneToSurfaceMatrix,
  getPlaneToWorldMatrix,
  resolveSelectionPlane,
  resolveSelectionPlaneAtPoint,
  type SelectionPlane,
} from "../pixel-selection/plane";
import {
  rasterizeEllipse,
  rasterizePolygon,
  rasterizeRect,
} from "../pixel-selection/rasterize";
import * as sampling from "../pixel-selection/sampling-commands";
import { selectSubject } from "../pixel-selection/select-subject";
import { getSelectionScreenRect } from "../pixel-selection/selection-screen-rect";
import type { RasterPoint, RasterRect } from "../raster/contracts";
import { isPixelSelectionTool } from "../tools/selection/selection-gesture";
import { PixelSelectionQuickMask } from "./pixel-selection-quick-mask";
import { PixelSelectionTransform } from "./pixel-selection-transform";

/**
 * `editor.pixelSelection`: owns the session-scoped Pixel Selection, its
 * undoable history steps, gesture preview, and the contour cache. Geometry
 * lives in `pixel-selection/*`; this stays a thin facade.
 */
export class PixelSelectionManager {
  /** Select > Color Range while its dialog is open. */
  readonly colorRange: ColorRangeSession;
  private readonly contourPaths = new WeakMap<PixelSelection, string>();
  /** The command dialog the app should show, opened by a shortcut or menu. */
  dialog: PixelSelectionDialogId | null = null;
  private readonly editor: Editor;
  private preview: PixelSelectionPreview | null = null;
  private revision = 0;
  private state: PixelSelectionState = EMPTY_PIXEL_SELECTION_STATE;
  readonly quickMask: PixelSelectionQuickMask;
  readonly transform: PixelSelectionTransform;

  constructor(editor: Editor) {
    this.editor = editor;
    this.colorRange = new ColorRangeSession(editor);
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

  /** What Reselect restores; null while it no longer fits its plane. */
  get previous() {
    const { previous } = this.state;

    return previous && this.fitsPlane(previous) ? previous : null;
  }

  get isQuickMask() {
    return this.state.quickMask;
  }

  /** Q: Quick Mask shows the selection as an editable red-tinted mask. */
  toggleQuickMask() {
    const quickMask = !this.state.quickMask;

    this.editor.cancelRasterStroke();
    this.transform.commit();
    return this.commit(
      { ...this.state, quickMask },
      quickMask ? "quick mask" : "exit quick mask"
    );
  }

  /**
   * The mask Brush and Eraser strokes on `nodeId` composite through, in
   * that Raster's surface units. Null paints everywhere.
   */
  getStrokeSelection(nodeId: string) {
    const mask = this.state.quickMask ? null : this.getMask();
    const plane = mask ? this.getPlane() : null;
    const planeToSurface = plane
      ? getPlaneToSurfaceMatrix(this.editor, plane, nodeId)
      : null;

    return mask && planeToSurface ? { mask, planeToSurface } : null;
  }

  /**
   * True while every canvas press belongs to Pixel Selection, over layers
   * and handles alike: a selection tool, Color Range, or Transform Selection.
   */
  get capturesCanvasPresses() {
    return Boolean(
      this.transform.session ||
      this.colorRange.state ||
      isPixelSelectionTool(this.editor.activeTool)
    );
  }

  /** True while Crop, Color Range, or Transform Selection holds the canvas. */
  get isModal() {
    return Boolean(
      this.editor.rasterCropSession ||
      this.colorRange.state ||
      this.transform.session
    );
  }

  /** True when a selection shows on the active layer's plane. */
  get isActive() {
    return Boolean(this.getMask());
  }

  /**
   * The visible selection's mask; hidden when another plane is active or
   * the plane was resized under it (Undo of the resize shows it again).
   */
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

  /** The plane selection commands act on. */
  getPlane(): SelectionPlane | null {
    const planeId = this.getMask() ? this.state.current?.planeId : null;

    return planeId
      ? resolveSelectionPlane(this.editor, planeId)
      : resolveSelectionPlane(this.editor);
  }

  /** The plane a gesture at a world point selects on. */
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
    this.editor.notifyInteractionPreviewChanged();
  }

  subscribe(listener: () => void) {
    return this.editor.subscribeInteractionPreview(listener);
  }

  /** Combines `mask` into the selection as one undoable step. */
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

    // An empty result deselects only a selection that exists somewhere.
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

  selectRect(rect: RasterRect, options: PixelSelectionShapeOptions = {}) {
    return this.selectShape(rasterizeRect, rect, options);
  }

  selectEllipse(rect: RasterRect, options: PixelSelectionShapeOptions = {}) {
    return this.selectShape(rasterizeEllipse, rect, options);
  }

  selectPolygon(
    points: readonly RasterPoint[],
    options: PixelSelectionShapeOptions = {}
  ) {
    return this.selectShape(rasterizePolygon, points, options);
  }

  selectAll() {
    const plane = this.getPlane();

    return plane
      ? this.set(createFullMask(plane.width, plane.height), {
          historyName: "select all",
          planeId: plane.id,
        })
      : false;
  }

  deselect() {
    const { current } = this.state;

    return current
      ? this.commit(
          { ...this.state, current: null, previous: current },
          "deselect"
        )
      : false;
  }

  reselect() {
    const { current } = this.state;
    const { previous } = this;

    return previous && previous !== current
      ? this.commit({ ...this.state, current: previous }, "reselect")
      : false;
  }

  invert() {
    const plane = this.getPlane();
    const mask = this.getMask();

    return plane && mask
      ? this.set(invertMask(mask, plane.width, plane.height), {
          historyName: "inverse selection",
          planeId: plane.id,
        })
      : false;
  }

  /** Moves the selection outline (not pixels) by whole plane px. */
  translate(dx: number, dy: number) {
    const mask = this.getMask();
    const planeId = this.state.current?.planeId;

    if (!(mask && planeId) || (Math.round(dx) === 0 && Math.round(dy) === 0)) {
      return false;
    }

    return this.set(translateMask(mask, dx, dy), {
      historyName: "move selection",
      planeId,
    });
  }

  canRun(id: PixelSelectionCommandId) {
    return canRunPixelSelectionCommand(this.editor, id);
  }

  run(id: PixelSelectionCommandId) {
    return runPixelSelectionCommand(this.editor, id);
  }

  openDialog(dialog: PixelSelectionDialogId) {
    this.dialog = dialog;
    this.editor.notifyInteractionPreviewChanged();
  }

  closeDialog() {
    this.dialog = null;
    this.editor.notifyInteractionPreviewChanged();
  }

  /** True when the active layer is a Raster pixel commands can edit. */
  get canEditPixels() {
    return Boolean(resolvePixelTarget(this.editor));
  }

  /** Delete/Backspace: clears the selected pixels of the active Raster. */
  clear() {
    return clearSelectedPixels(this.editor);
  }

  fill(options: FillOptions) {
    return fillSelection(this.editor, options);
  }

  copy() {
    return copyPixels(this.editor);
  }

  cut() {
    return cutPixels(this.editor);
  }

  layerViaCopy() {
    return createLayerFromSelection(this.editor, { cut: false });
  }

  layerViaCut() {
    return createLayerFromSelection(this.editor, { cut: true });
  }

  crop() {
    return cropToSelection(this.editor);
  }

  getChannels() {
    return getSelectionChannels(this.editor);
  }

  getNextChannelName() {
    return getNextChannelName(this.getChannels());
  }

  saveSelection(name?: string) {
    return saveSelection(this.editor, name);
  }

  loadSelection(channelId: string, options?: LoadSelectionOptions) {
    return loadSelection(this.editor, channelId, options);
  }

  /** ⌘-click on a layer-mask thumbnail: the mask's values as a selection. */
  loadMask(
    nodeId: string | null = this.editor.activeLayerId,
    { mode = "replace" }: { mode?: SelectionMode } = {}
  ) {
    const loaded = nodeId ? getLayerMaskSelection(this.editor, nodeId) : null;
    return loaded
      ? this.set(loaded.mask, {
          historyName: "load selection",
          mode,
          planeId: loaded.plane.id,
        })
      : false;
  }

  deleteChannel(channelId: string) {
    return deleteSelectionChannel(this.editor, channelId);
  }

  /** True when the host can run Generative Fill on a selection. */
  get canEdit() {
    return Boolean(this.editor.pixelSelectionHost?.editSelection);
  }

  exportMask() {
    return exportMask(this.editor);
  }

  exportPlaneImage() {
    return exportPlaneImage(this.editor);
  }

  applyEdit(png: Blob, options: ApplyEditOptions) {
    return applyEdit(this.editor, png, options);
  }

  requestEdit(prompt: string, options?: { signal?: AbortSignal }) {
    return requestEdit(this.editor, prompt, options);
  }

  /** Where the contextual task bar anchors; null while a gesture runs. */
  getTaskBarRect() {
    return this.preview ||
      this.state.quickMask ||
      this.editor.rasterStrokeRuntime.hasActiveSession()
      ? null
      : getSelectionScreenRect(this.editor);
  }

  /**
   * Deselects inside a caller's history step (crop, layer via copy) and
   * returns the effect that restores the selection on undo. `reselect` is
   * what Reselect brings back, when the step moved the plane under it.
   */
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

  /** Magic Wand at a plane point; unset options use the tool settings. */
  magicWand(point: RasterPoint, options?: sampling.MagicWandOptions) {
    return sampling.magicWand(this.editor, point, options);
  }

  /** One Quick Selection stroke along plane points. */
  quickSelect(
    points: readonly RasterPoint[],
    options?: sampling.QuickSelectOptions
  ) {
    return sampling.quickSelect(this.editor, points, options);
  }

  selectColorRange(options: sampling.ColorRangeCommandOptions) {
    return sampling.selectColorRange(this.editor, options);
  }

  selectSubject(options?: { planeId?: string; signal?: AbortSignal }) {
    return selectSubject(this.editor, options);
  }

  feather(radius: number) {
    return this.modify("feather", radius);
  }

  expand(radius: number) {
    return this.modify("expand", radius);
  }

  contract(radius: number, options?: ContractOptions) {
    return this.modify("contract", radius, options);
  }

  smooth(radius: number) {
    return this.modify("smooth", radius);
  }

  border(width: number) {
    return this.modify("border", width);
  }

  /** Select > Modify: one undo step named after the command. */
  modify(command: ModifyCommand, amount: number, options?: ContractOptions) {
    const mask = this.getMask();
    const planeId = this.state.current?.planeId;

    return mask && planeId
      ? this.set(modifyMask(mask, command, amount, options), {
          historyName: command,
          planeId,
        })
      : false;
  }

  /** Clears selection state without history: document load, new, reset. */
  reset() {
    this.colorRange.close();
    this.state = EMPTY_PIXEL_SELECTION_STATE;
    this.preview = null;
    this.transform.cancel();
    this.quickMask.reset();
    this.editor.notifyInteractionPreviewChanged();
  }

  private selectShape<T>(
    rasterize: (
      plane: SelectionPlane,
      shape: T,
      antiAlias?: boolean
    ) => SelectionMask | null,
    shape: T,
    { antiAlias = true, feather = 0, ...options }: PixelSelectionShapeOptions
  ) {
    const plane = options.planeId
      ? resolveSelectionPlane(this.editor, options.planeId)
      : this.getPlane();

    if (!plane) {
      return false;
    }

    const mask = featherMask(rasterize(plane, shape, antiAlias), feather);

    return this.set(mask, { ...options, planeId: plane.id });
  }

  private fitsPlane(selection: PixelSelection) {
    const plane = resolveSelectionPlane(this.editor, selection.planeId);

    return (
      plane?.id === selection.planeId &&
      plane.width === selection.mask.planeWidth &&
      plane.height === selection.mask.planeHeight
    );
  }

  private toSelection(planeId: string, mask: SelectionMask): PixelSelection {
    this.revision += 1;
    return { mask, planeId, revision: this.revision };
  }

  private commit(next: PixelSelectionState, historyName: string) {
    const before = this.state;
    const mark = this.editor.markHistoryStep(historyName);

    this.apply(next);
    this.editor.commitHistoryStep(mark, {
      redo: () => this.apply(next),
      session: true,
      undo: () => this.apply(before),
    });
    return true;
  }

  private apply(state: PixelSelectionState) {
    this.state = state;
    this.transform.sync();

    if (!state.quickMask) {
      this.quickMask.reset();
    }
    this.editor.notifyInteractionPreviewChanged();
  }

  private dropOrphans() {
    const { current, previous } = this.state;
    const exists = (selection: PixelSelection | null) =>
      Boolean(selection && this.editor.getNode(selection.planeId));

    if ((current && !exists(current)) || (previous && !exists(previous))) {
      this.apply({
        ...this.state,
        current: exists(current) ? current : null,
        previous: exists(previous) ? previous : null,
      });
    }
  }
}
