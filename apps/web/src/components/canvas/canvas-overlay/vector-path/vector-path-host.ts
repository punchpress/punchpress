import type { Editor } from "@punchpress/engine";
import type {
  VectorPaperSessionHost,
  VectorPaperThemeTokens,
  VectorPoint2D,
} from "@punchpress/engine/vector-path";
import { getDefaultVectorPaperThemeTokens } from "@/editor-react/vector-path-bridge";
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

  if (!(host && viewer && editor.viewport.zoom > 0)) {
    return null;
  }

  const rect = host.getBoundingClientRect();

  return {
    x: viewer.getScrollLeft() + (clientX - rect.left) / editor.viewport.zoom,
    y: viewer.getScrollTop() + (clientY - rect.top) / editor.viewport.zoom,
  };
};

export const resolveVectorPaperThemeTokens = (
  canvas: HTMLCanvasElement
): VectorPaperThemeTokens => {
  const defaults = getDefaultVectorPaperThemeTokens();

  return {
    anchorSelectedWidthPx: resolveCanvasThemeLengthPx(
      canvas,
      CANVAS_THEME_VARS.anchorSelectedWidth,
      defaults.anchorSelectedWidthPx
    ),
    anchorWidthPx: resolveCanvasThemeLengthPx(
      canvas,
      CANVAS_THEME_VARS.anchorWidth,
      defaults.anchorWidthPx
    ),
    handleLineWidthPx: resolveCanvasThemeLengthPx(
      canvas,
      CANVAS_THEME_VARS.handleLineWidth,
      defaults.handleLineWidthPx
    ),
    hoverHalo: resolveCanvasThemeColor(
      canvas,
      CANVAS_THEME_VARS.selectedStrong,
      defaults.hoverHalo
    ),
    indicatorWidthPx: resolveCanvasThemeLengthPx(
      canvas,
      CANVAS_THEME_VARS.indicatorWidth,
      defaults.indicatorWidthPx
    ),
    selected: resolveCanvasThemeColor(
      canvas,
      CANVAS_THEME_VARS.selected,
      defaults.selected
    ),
    surface: resolveCanvasThemeColor(
      canvas,
      CANVAS_THEME_VARS.surface,
      defaults.surface
    ),
    warning: resolveCanvasThemeColor(
      canvas,
      CANVAS_THEME_VARS.warning,
      defaults.warning
    ),
    warningSoft: resolveCanvasThemeColor(
      canvas,
      CANVAS_THEME_VARS.warningSoft,
      defaults.warningSoft
    ),
    warningStrong: resolveCanvasThemeColor(
      canvas,
      CANVAS_THEME_VARS.warningStrong,
      defaults.warningStrong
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
      const visualOwnerNodeId =
        editor.tools.pathEditing.getVisualOwnerNodeId(nodeId);
      const visualOwnerNode = visualOwnerNodeId
        ? editor.nodes.get(visualOwnerNodeId)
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
