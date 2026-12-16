import type { RasterPoint } from "../contracts";
import {
  deleteSelectionChannel,
  getNextChannelName,
  getSelectionChannels,
  type LoadSelectionOptions,
  loadSelection,
  saveSelection,
} from "./channels";
import {
  canRunPixelSelectionCommand,
  type PixelSelectionCommandId,
  type PixelSelectionDialogId,
  runPixelSelectionCommand,
} from "./commands";
import { cropToSelection } from "./crop-to-selection";
import {
  type ApplyEditOptions,
  applyEdit,
  exportMask,
  exportPlaneImage,
  requestEdit,
} from "./generative-edit";
import type { SelectionMode } from "./mask";
import {
  getLayerMaskSelection,
  getSelectionCoverage as getPixelSelectionCoverage,
} from "./mask-selection";
import { MODIFY_LIMITS, type ModifyCommand } from "./modify";
import { Paint } from "./paint";
import {
  copyPixels,
  createLayerFromSelection,
  cutPixels,
} from "./pixel-layers";
import {
  clearSelectedPixels,
  type FillOptions,
  fillSelection,
} from "./pixel-operations";
import { PixelSelectionOperations } from "./pixel-selection-operations";
import { resolvePixelTarget } from "./pixel-target";
import * as sampling from "./sampling-commands";
import { selectSubject } from "./select-subject";
import { getSelectionScreenRect } from "./selection-screen-rect";

export class PixelSelectionManager extends PixelSelectionOperations {
  readonly paint = new Paint(this.editor);
  dialog: PixelSelectionDialogId | null = null;

  canRun(id: PixelSelectionCommandId) {
    return canRunPixelSelectionCommand(this.editor, id);
  }

  run(id: PixelSelectionCommandId) {
    return runPixelSelectionCommand(this.editor, id);
  }

  openDialog(dialog: PixelSelectionDialogId) {
    this.dialog = dialog;
    this.editor.selection.preview.notifyInteractionChanged();
  }

  closeDialog() {
    this.dialog = null;
    this.editor.selection.preview.notifyInteractionChanged();
  }

  get canEditPixels() {
    return Boolean(resolvePixelTarget(this.editor));
  }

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

  getSelectionCoverage(nodeId: string) {
    return getPixelSelectionCoverage(this.editor, nodeId);
  }

  getModifyLimits(command: ModifyCommand) {
    return MODIFY_LIMITS[command];
  }

  loadMask(
    nodeId: string | null = this.editor.nodes.activeLayerId,
    {
      altKey = false,
      mode,
      shiftKey = false,
    }: {
      altKey?: boolean;
      mode?: SelectionMode;
      shiftKey?: boolean;
    } = {}
  ) {
    const resolvedMode: SelectionMode =
      mode ??
      (shiftKey && altKey
        ? "intersect"
        : shiftKey
          ? "add"
          : altKey
            ? "subtract"
            : "replace");
    const loaded = nodeId ? getLayerMaskSelection(this.editor, nodeId) : null;
    return loaded
      ? this.set(loaded.mask, {
          historyName: "load selection",
          mode: resolvedMode,
          planeId: loaded.plane.id,
        })
      : false;
  }

  deleteChannel(channelId: string) {
    return deleteSelectionChannel(this.editor, channelId);
  }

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

  getTaskBarRect() {
    return (this.edit.active && this.edit.session?.mode !== "Free Transform") ||
      this.preview ||
      this.state.quickMask ||
      this.editor.rasterStrokeRuntime.hasActiveSession()
      ? null
      : getSelectionScreenRect(this.editor);
  }

  magicWand(point: RasterPoint, options?: sampling.MagicWandOptions) {
    return sampling.magicWand(this.editor, point, options);
  }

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
}
