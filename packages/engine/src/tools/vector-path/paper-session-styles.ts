import type paper from "paper";
import paperCore from "paper/dist/paper-core.js";
import type {
  VectorMatrix2D,
  VectorPaperThemeTokens,
  VectorPoint2D,
} from "./types";

const paperRuntime = paperCore as unknown as typeof paper;

const ANCHOR_SELECTED_STROKE_WIDTH_FALLBACK_PX = 1.5;
const ANCHOR_STROKE_WIDTH_FALLBACK_PX = 2;
const GUIDE_STROKE_WIDTH_FALLBACK_PX = 1.5;
const HANDLE_LINE_STROKE_WIDTH_FALLBACK_PX = 1.25;
const HANDLE_RADIUS_PX = 6;

export const HANDLE_HOVER_RADIUS_PX = HANDLE_RADIUS_PX + 5;
export const PREVIEW_DASH_ARRAY = [8, 6];

export const DEFAULT_VECTOR_PAPER_THEME_TOKENS: VectorPaperThemeTokens = {
  anchorSelectedWidthPx: ANCHOR_SELECTED_STROKE_WIDTH_FALLBACK_PX,
  anchorWidthPx: ANCHOR_STROKE_WIDTH_FALLBACK_PX,
  handleLineWidthPx: HANDLE_LINE_STROKE_WIDTH_FALLBACK_PX,
  hoverHalo: "rgb(110 165 255)",
  indicatorWidthPx: GUIDE_STROKE_WIDTH_FALLBACK_PX,
  selected: "rgb(22 93 252)",
  surface: "rgb(255 255 255)",
  warning: "rgb(239 68 68)",
  warningSoft: "rgb(255 122 147)",
  warningStrong: "rgb(255 69 104)",
};

export interface VectorPaperSceneStyles {
  anchorSelectedWidthPx: number;
  anchorWidthPx: number;
  handleLineWidthPx: number;
  hoverHalo: paper.Color;
  indicatorWidthPx: number;
  selected: paper.Color;
  shadow: paper.Color;
  surface: paper.Color;
  warning: paper.Color;
  warningSoft: paper.Color;
  warningStrong: paper.Color;
}

export const getSceneStyles = (
  scope: paper.PaperScope,
  resolveThemeTokens?: (canvas: HTMLCanvasElement) => VectorPaperThemeTokens
): VectorPaperSceneStyles => {
  const canvas = scope.view?.element ?? null;
  const tokens =
    canvas && resolveThemeTokens
      ? resolveThemeTokens(canvas)
      : DEFAULT_VECTOR_PAPER_THEME_TOKENS;

  const warningSoft = new scope.Color(tokens.warningSoft);
  warningSoft.alpha = 0.42;

  const warningStrong = new scope.Color(tokens.warningStrong);
  warningStrong.alpha = 0.98;

  return {
    anchorSelectedWidthPx: tokens.anchorSelectedWidthPx,
    anchorWidthPx: tokens.anchorWidthPx,
    handleLineWidthPx: tokens.handleLineWidthPx,
    hoverHalo: new scope.Color(tokens.hoverHalo),
    indicatorWidthPx: tokens.indicatorWidthPx,
    selected: new scope.Color(tokens.selected),
    shadow: new scope.Color(0, 0, 0, 0.18),
    surface: new scope.Color(tokens.surface),
    warning: new scope.Color(tokens.warning),
    warningSoft,
    warningStrong,
  };
};

export const projectPoint = (
  matrix: VectorMatrix2D,
  point: VectorPoint2D
): paper.Point => {
  return new paperRuntime.Point(
    point.x * matrix.a + point.y * matrix.c + matrix.e,
    point.x * matrix.b + point.y * matrix.d + matrix.f
  );
};

export const projectVector = (
  matrix: VectorMatrix2D,
  point: VectorPoint2D
): paper.Point => {
  return new paperRuntime.Point(
    point.x * matrix.a + point.y * matrix.c,
    point.x * matrix.b + point.y * matrix.d
  );
};

export const getZeroPoint = (): paper.Point => new paperRuntime.Point(0, 0);
