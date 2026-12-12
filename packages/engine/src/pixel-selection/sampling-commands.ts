import type { Editor } from "../editor";
import type { RasterPlanePixels, RasterPoint } from "../raster/contracts";
import { type ColorRangeOptions, colorRangeMask } from "./color-range";
import { floodSelect } from "./flood";
import type { SelectionMask } from "./mask";
import type { PixelSelectionCommitOptions } from "./pixel-selection-state";
import { resolveSelectionPlane, type SelectionPlane } from "./plane";
import { quickSelectRegion } from "./quick-select";
import { regionToMask } from "./region-to-mask";
import { samplePlane } from "./sample-plane";

type SamplingOptions = PixelSelectionCommitOptions & {
  sampleAllLayers?: boolean;
};

export type MagicWandOptions = SamplingOptions & {
  antiAlias?: boolean;
  contiguous?: boolean;
  tolerance?: number;
};

export type ColorRangeCommandOptions = SamplingOptions & ColorRangeOptions;

export type QuickSelectOptions = SamplingOptions & {
  antiAlias?: boolean;
  /** Brush diameter in plane px. */
  size?: number;
};

/** Magic Wand at a plane point. Unset options use the tool settings. */
export const magicWand = (
  editor: Editor,
  point: RasterPoint,
  options: MagicWandOptions = {}
) => {
  const settings = editor.selectionToolSettings;

  return selectFromPixels(
    editor,
    options,
    (pixels) =>
      regionToMask(
        floodSelect(pixels, [point], {
          contiguous: options.contiguous ?? settings.contiguous,
          tolerance: options.tolerance ?? settings.tolerance,
        }),
        options.antiAlias ?? settings.antiAlias
      ),
    "magic wand"
  );
};

export const selectColorRange = (
  editor: Editor,
  options: ColorRangeCommandOptions
) =>
  selectFromPixels(
    editor,
    options,
    (pixels) => colorRangeMask(pixels, options),
    "color range"
  );

/** One Quick Selection stroke along plane points. */
export const quickSelect = (
  editor: Editor,
  points: readonly RasterPoint[],
  options: QuickSelectOptions = {}
) => {
  const settings = editor.selectionToolSettings;

  return selectFromPixels(
    editor,
    options,
    (pixels) =>
      quickSelectMask(pixels, points, {
        antiAlias: options.antiAlias ?? settings.antiAlias,
        size: options.size ?? settings.quickSelectionSize,
      }),
    "quick selection"
  );
};

export const quickSelectMask = (
  pixels: RasterPlanePixels,
  points: readonly RasterPoint[],
  { antiAlias, size }: { antiAlias: boolean; size: number }
) =>
  regionToMask(
    quickSelectRegion(pixels, { points, radius: size / 2 }),
    antiAlias
  );

/** The plane a sampling command acts on: an explicit id or the current one. */
export const resolveSamplingPlane = (
  editor: Editor,
  planeId?: string
): SelectionPlane | null =>
  planeId
    ? resolveSelectionPlane(editor, planeId)
    : editor.pixelSelection.getPlane();

/**
 * What a sample is read against: true while the plane node and the
 * selection are unchanged, so a commit after the sample settles can drop
 * results that a newer selection or a plane edit made stale.
 */
export const captureSamplingBasis = (editor: Editor, planeId: string) => {
  const node = editor.getNode(planeId);
  const selection = editor.pixelSelection.current;

  return () =>
    Boolean(node) &&
    editor.getNode(planeId) === node &&
    editor.pixelSelection.current === selection;
};

// Samples the plane, builds a mask, and commits it as one history step.
// False when nothing could be sampled or the plane or selection changed
// meanwhile.
const selectFromPixels = async (
  editor: Editor,
  { mode, planeId, sampleAllLayers, historyName }: SamplingOptions,
  build: (pixels: RasterPlanePixels) => SelectionMask | null,
  defaultHistoryName: string
) => {
  const plane = resolveSamplingPlane(editor, planeId);
  const isCurrent = plane ? captureSamplingBasis(editor, plane.id) : null;
  const pixels = plane
    ? await samplePlane(editor, plane, {
        sampleAllLayers:
          sampleAllLayers ?? editor.selectionToolSettings.sampleAllLayers,
      })
    : null;

  if (!(plane && pixels && isCurrent?.())) {
    return false;
  }

  return editor.pixelSelection.set(build(pixels), {
    historyName: historyName ?? defaultHistoryName,
    mode,
    planeId: plane.id,
  });
};
