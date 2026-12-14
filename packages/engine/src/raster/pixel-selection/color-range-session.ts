import type { Editor } from "../../editor";
import type { Tool } from "../../tools";
import type { RasterPlanePixels, RasterPoint } from "../contracts";
import {
  COLOR_RANGE_FUZZINESS,
  colorRangeMask,
  type RgbColor,
} from "./color-range";
import type { SelectionMask } from "./mask";
import { worldToPlanePoint } from "./plane";
import { samplePlane } from "./sample-plane";
import { resolveSamplingPlane } from "./sampling-commands";

type ColorRangeEyedropper = "add" | "set" | "subtract";

export type ColorRangeState = {
  readonly colors: readonly RgbColor[];
  readonly excludedColors: readonly RgbColor[];
  readonly eyedropper: ColorRangeEyedropper;
  readonly fuzziness: number;
  readonly invert: boolean;
  readonly planeId: string;
  readonly preview: SelectionMask | null;
  readonly sampleAllLayers: boolean;
  readonly status: "loading" | "ready" | "unavailable";
};

type ColorRangeSettings = Pick<
  ColorRangeState,
  "eyedropper" | "fuzziness" | "invert" | "sampleAllLayers"
>;

const THUMBNAIL_SIZE = 240;

export class ColorRangeSession {
  readonly fuzzinessRange = COLOR_RANGE_FUZZINESS;
  state: ColorRangeState | null = null;
  private readonly editor: Editor;
  private pixels: RasterPlanePixels | null = null;
  private request = 0;
  private readonly sampler: Tool | null;
  private thumbnail: RasterPlanePixels | null = null;

  constructor(editor: Editor, sampler: Tool | null = null) {
    this.editor = editor;
    this.sampler = sampler;
  }

  get samplingTool() {
    return this.state ? this.sampler : null;
  }

  open(settings: Partial<ColorRangeSettings> = {}) {
    const plane = resolveSamplingPlane(this.editor);

    if (!plane) {
      return false;
    }

    this.setState({
      colors: [],
      excludedColors: [],
      eyedropper: "set",
      fuzziness: COLOR_RANGE_FUZZINESS.default,
      invert: false,
      planeId: plane.id,
      preview: null,
      sampleAllLayers: this.editor.tools.selectionToolSettings.sampleAllLayers,
      status: "loading",
      ...settings,
    });
    void this.load();
    return true;
  }

  update(patch: Partial<ColorRangeSettings>) {
    const { state } = this;

    if (!state) {
      return;
    }

    const resample =
      patch.sampleAllLayers !== undefined &&
      patch.sampleAllLayers !== state.sampleAllLayers;

    this.setState({
      ...state,
      ...patch,
      status: resample ? "loading" : state.status,
    });

    if (resample) {
      void this.load();
    }
  }

  sampleAt(
    point: RasterPoint,
    event: { altKey?: boolean; shiftKey?: boolean } = {}
  ) {
    const { pixels, state } = this;
    const plane = state
      ? resolveSamplingPlane(this.editor, state.planeId)
      : null;
    const local = plane ? worldToPlanePoint(this.editor, plane, point) : null;

    if (!(state && pixels && local)) {
      return false;
    }

    const x = Math.floor(local.x);
    const y = Math.floor(local.y);

    if (x < 0 || y < 0 || x >= pixels.width || y >= pixels.height) {
      return false;
    }

    const offset = (y * pixels.width + x) * 4;
    const color = {
      b: pixels.data[offset + 2],
      g: pixels.data[offset + 1],
      r: pixels.data[offset],
    };
    const dropper = getDropper(state.eyedropper, event);

    this.setState({
      ...state,
      colors:
        dropper === "set"
          ? [color]
          : dropper === "add"
            ? [...state.colors, color]
            : state.colors,
      excludedColors:
        dropper === "subtract"
          ? [...state.excludedColors, color]
          : dropper === "set"
            ? []
            : state.excludedColors,
    });
    return true;
  }

  get canCommit() {
    return Boolean(
      this.pixels && this.state?.status === "ready" && this.state.colors.length
    );
  }

  commit() {
    const { pixels, state } = this;

    if (!this.canCommit) {
      return false;
    }

    this.close();

    if (!(pixels && state && this.editor.nodes.get(state.planeId))) {
      return false;
    }

    return this.editor.pixelSelection.set(colorRangeMask(pixels, state), {
      historyName: "color range",
      planeId: state.planeId,
    });
  }

  close() {
    this.request += 1;
    this.pixels = null;
    this.thumbnail = null;
    this.state = null;
    this.editor.selection.preview.notifyInteractionChanged();
  }

  private async load() {
    this.request += 1;
    const request = this.request;
    const opened = this.state;
    const plane = opened
      ? resolveSamplingPlane(this.editor, opened.planeId)
      : null;
    const pixels = plane
      ? await samplePlane(this.editor, plane, {
          sampleAllLayers: opened?.sampleAllLayers,
        })
      : null;

    if (!this.state || request !== this.request) {
      return;
    }

    this.pixels = pixels;
    this.thumbnail = pixels ? downsample(pixels, THUMBNAIL_SIZE) : null;
    this.setState({ ...this.state, status: pixels ? "ready" : "unavailable" });
  }

  private setState(next: ColorRangeState) {
    this.state = {
      ...next,
      preview:
        this.thumbnail && next.colors.length > 0
          ? colorRangeMask(this.thumbnail, next)
          : null,
    };
    this.editor.selection.preview.notifyInteractionChanged();
  }
}

const getDropper = (
  dropper: ColorRangeEyedropper,
  { altKey, shiftKey }: { altKey?: boolean; shiftKey?: boolean }
): ColorRangeEyedropper => {
  if (altKey) {
    return "subtract";
  }

  return shiftKey ? "add" : dropper;
};

const downsample = (pixels: RasterPlanePixels, size: number) => {
  const scale = Math.min(1, size / Math.max(pixels.width, pixels.height));
  const width = Math.max(1, Math.round(pixels.width * scale));
  const height = Math.max(1, Math.round(pixels.height * scale));
  const data = new Uint8ClampedArray(width * height * 4);

  for (let y = 0; y < height; y += 1) {
    const sourceY = Math.min(pixels.height - 1, Math.floor((y + 0.5) / scale));

    for (let x = 0; x < width; x += 1) {
      const sourceX = Math.min(pixels.width - 1, Math.floor((x + 0.5) / scale));
      const source = (sourceY * pixels.width + sourceX) * 4;

      data.set(pixels.data.subarray(source, source + 4), (y * width + x) * 4);
    }
  }

  return { data, height, width };
};
