import type { Editor } from "../../editor";
import type { RasterPlanePixels, RasterPoint } from "../contracts";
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
  size?: number;
};

export const magicWand = (
  editor: Editor,
  point: RasterPoint,
  options: MagicWandOptions = {}
) => {
  const settings = editor.tools.selectionToolSettings;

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

export const quickSelect = (
  editor: Editor,
  points: readonly RasterPoint[],
  options: QuickSelectOptions = {}
) => {
  const settings = editor.tools.selectionToolSettings;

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

export const resolveSamplingPlane = (
  editor: Editor,
  planeId?: string
): SelectionPlane | null =>
  planeId
    ? resolveSelectionPlane(editor, planeId)
    : editor.pixelSelection.getPlane();

export const captureSamplingBasis = (editor: Editor, planeId: string) => {
  const node = editor.nodes.get(planeId);
  const selection = editor.pixelSelection.current;

  return () =>
    Boolean(node) &&
    editor.nodes.get(planeId) === node &&
    editor.pixelSelection.current === selection;
};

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
          sampleAllLayers ?? editor.tools.selectionToolSettings.sampleAllLayers,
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
