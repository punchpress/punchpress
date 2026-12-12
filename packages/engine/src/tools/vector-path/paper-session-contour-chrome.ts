import type paper from "paper";
import { getVectorAnchorHoverHaloRadiusPx } from "./hover-halo";
import {
  createAnchorItem,
  createHandleItem,
  createHandleLine,
  createHoverHaloItem,
  type VectorSegmentChrome,
} from "./paper-session-render";
import {
  HANDLE_HOVER_RADIUS_PX,
  type VectorPaperSceneStyles,
} from "./paper-session-styles";

export const createContourChrome = (
  scope: paper.PaperScope,
  styles: VectorPaperSceneStyles,
  contourIndex: number,
  point: paper.Point,
  segmentIndex: number
): VectorSegmentChrome => {
  const anchorHalo = createHoverHaloItem(
    scope,
    styles,
    point,
    getVectorAnchorHoverHaloRadiusPx()
  );
  const anchor = createAnchorItem(scope, styles, point);
  const handleInLine = createHandleLine(scope, styles, point, point);
  const handleOutLine = createHandleLine(scope, styles, point, point);
  const handleInHalo = createHoverHaloItem(
    scope,
    styles,
    point,
    HANDLE_HOVER_RADIUS_PX
  );
  const handleIn = createHandleItem(scope, styles, point);
  const handleOutHalo = createHoverHaloItem(
    scope,
    styles,
    point,
    HANDLE_HOVER_RADIUS_PX
  );
  const handleOut = createHandleItem(scope, styles, point);

  anchorHalo.insertBelow(anchor);
  handleInHalo.insertBelow(handleIn);
  handleOutHalo.insertBelow(handleOut);

  anchor.data = {
    contourIndex,
    role: "anchor",
    segmentIndex,
  };
  handleIn.data = {
    contourIndex,
    role: "handle-in",
    segmentIndex,
  };
  handleOut.data = {
    contourIndex,
    role: "handle-out",
    segmentIndex,
  };

  return {
    anchor,
    anchorHalo,
    handleIn,
    handleInHalo,
    handleInLine,
    handleOut,
    handleOutHalo,
    handleOutLine,
  };
};
