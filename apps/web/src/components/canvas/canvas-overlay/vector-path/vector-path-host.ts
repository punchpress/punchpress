import type { Editor } from "@punchpress/engine";
import {
  DEFAULT_VECTOR_PAPER_THEME_TOKENS,
  type VectorPaperSessionHost,
  type VectorPaperThemeTokens,
  type VectorPoint2D,
} from "@punchpress/engine/vector-path";
import {
  getActiveVectorPathCursorToken,
  getVectorPathCursorToken,
  setActiveCanvasCursorCompanion,
  setActiveCanvasCursorToken,
  setCanvasCursorToken,
} from "../../canvas-cursor-policy";
import {
  CANVAS_THEME_VARS,
  resolveCanvasThemeColor,
  resolveCanvasThemeLengthPx,
} from "../visuals/theme";
import {
  getCanvasDeepLeafNodeIdAtPoint,
  getCanvasVectorChildPathNodeIdAtPoint,
} from "./canvas-node-hit-target";

export const getHostCanvasPoint = (
  editor: Editor,
  clientX: number,
  clientY: number
): VectorPoint2D | null => {
  const host = editor.hostRef;
  const viewer = editor.viewerRef;

  if (!(host && viewer && editor.zoom > 0)) {
    return null;
  }

  const rect = host.getBoundingClientRect();

  return {
    x: viewer.getScrollLeft() + (clientX - rect.left) / editor.zoom,
    y: viewer.getScrollTop() + (clientY - rect.top) / editor.zoom,
  };
};

export const resolveVectorPaperThemeTokens = (
  canvas: HTMLCanvasElement
): VectorPaperThemeTokens => {
  return {
    anchorSelectedWidthPx: resolveCanvasThemeLengthPx(
      canvas,
      CANVAS_THEME_VARS.anchorSelectedWidth,
      DEFAULT_VECTOR_PAPER_THEME_TOKENS.anchorSelectedWidthPx
    ),
    anchorWidthPx: resolveCanvasThemeLengthPx(
      canvas,
      CANVAS_THEME_VARS.anchorWidth,
      DEFAULT_VECTOR_PAPER_THEME_TOKENS.anchorWidthPx
    ),
    handleLineWidthPx: resolveCanvasThemeLengthPx(
      canvas,
      CANVAS_THEME_VARS.handleLineWidth,
      DEFAULT_VECTOR_PAPER_THEME_TOKENS.handleLineWidthPx
    ),
    hoverHalo: resolveCanvasThemeColor(
      canvas,
      CANVAS_THEME_VARS.selectedStrong,
      DEFAULT_VECTOR_PAPER_THEME_TOKENS.hoverHalo
    ),
    indicatorWidthPx: resolveCanvasThemeLengthPx(
      canvas,
      CANVAS_THEME_VARS.indicatorWidth,
      DEFAULT_VECTOR_PAPER_THEME_TOKENS.indicatorWidthPx
    ),
    selected: resolveCanvasThemeColor(
      canvas,
      CANVAS_THEME_VARS.selected,
      DEFAULT_VECTOR_PAPER_THEME_TOKENS.selected
    ),
    surface: resolveCanvasThemeColor(
      canvas,
      CANVAS_THEME_VARS.surface,
      DEFAULT_VECTOR_PAPER_THEME_TOKENS.surface
    ),
    warning: resolveCanvasThemeColor(
      canvas,
      CANVAS_THEME_VARS.warning,
      DEFAULT_VECTOR_PAPER_THEME_TOKENS.warning
    ),
    warningSoft: resolveCanvasThemeColor(
      canvas,
      CANVAS_THEME_VARS.warningSoft,
      DEFAULT_VECTOR_PAPER_THEME_TOKENS.warningSoft
    ),
    warningStrong: resolveCanvasThemeColor(
      canvas,
      CANVAS_THEME_VARS.warningStrong,
      DEFAULT_VECTOR_PAPER_THEME_TOKENS.warningStrong
    ),
  };
};

export const createVectorPaperSessionHost = (
  canvas: HTMLCanvasElement,
  editor: Editor
): VectorPaperSessionHost => {
  return {
    getCanvasPoint: (clientX, clientY) => {
      return getHostCanvasPoint(editor, clientX, clientY);
    },
    getExternalCanvasNodeId: (nodeId, clientX, clientY) => {
      const visualOwnerNodeId = editor.getPathEditingVisualOwnerNodeId(nodeId);
      const visualOwnerNode = visualOwnerNodeId
        ? editor.getNode(visualOwnerNodeId)
        : null;
      const directChildNodeId =
        visualOwnerNode?.type === "vector"
          ? getCanvasVectorChildPathNodeIdAtPoint(
              editor,
              visualOwnerNode.id,
              clientX,
              clientY
            )
          : null;
      const hitNodeId =
        directChildNodeId ||
        getCanvasDeepLeafNodeIdAtPoint(editor, clientX, clientY);

      if (!(
        hitNodeId &&
        hitNodeId !== nodeId &&
        hitNodeId !== visualOwnerNodeId
      )) {
        return null;
      }

      return hitNodeId;
    },
    resolveThemeTokens: resolveVectorPaperThemeTokens,
    setActiveCursorCompanionLabel: (text) => {
      setActiveCanvasCursorCompanion(
        editor.hostRef,
        text
          ? {
              kind: "label",
              offsetX: 28,
              offsetY: -28,
              text,
            }
          : null
      );
    },
    setActiveCursorMode: (mode) => {
      setActiveCanvasCursorToken(
        editor.hostRef,
        getActiveVectorPathCursorToken(mode)
      );
    },
    setHoverCursorMode: (mode) => {
      setCanvasCursorToken(canvas, getVectorPathCursorToken(mode));
    },
  };
};
