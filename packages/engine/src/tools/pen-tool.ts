import type { Editor } from "../editor";
import type { Point } from "../nodes/primitives/geometry-types";
import {
  getPenHoverState,
  getPenPreviewState,
} from "./pen-tool-authoring-preview";
import {
  finishAuthoringSession,
  getActiveAuthoringSession,
  startAuthoringSession,
  startContinuationSession,
  startSelectedEndpointContinuationSession,
  syncAuthoringSessionAfterHistoryChange,
} from "./pen-tool-authoring-session";
import {
  beginDraftPlacement,
  cancelDraftPlacement,
  completeDraftPlacement,
  updateDraftPlacement,
} from "./pen-tool-draft-placement";
import {
  handlePenCanvasPointerDown,
  startExistingPointAction,
} from "./pen-tool-existing-point-state";
import {
  clearIdleHoverTarget,
  handlePenCanvasPointerLeave,
  handlePenCanvasPointerMove,
} from "./pen-tool-idle-state";
import type {
  PenAuthoringSession,
  PenContinuationTarget,
  PenEditableNode,
  PenHoverState,
  PenPlacementUpdateOptions,
} from "./pen-tool-types";
import {
  selectToolFromShortcut,
  Tool,
  type ToolCanvasPointerDownInfo,
  type ToolCanvasPointerMoveInfo,
  type ToolDeactivateOptions,
  type ToolKeyDownInfo,
  type ToolNodePointerDownInfo,
} from "./tool";

export class PenTool extends Tool {
  authoringSession: PenAuthoringSession | null;
  idleHoverTarget: PenHoverState | null;

  constructor(editor: Editor) {
    super(editor);
    this.authoringSession = null;
    this.idleHoverTarget = null;
  }

  getPreviewState() {
    return getPenPreviewState(this);
  }

  getHoverState() {
    return getPenHoverState(this);
  }

  hasActiveSession() {
    return Boolean(getActiveAuthoringSession(this));
  }

  onCanvasPointerDown(info: ToolCanvasPointerDownInfo) {
    return handlePenCanvasPointerDown(this, info);
  }

  onNodePointerDown({ event, node, point }: ToolNodePointerDownInfo) {
    if (point && !this.hasActiveSession()) {
      const existingPointAction = startExistingPointAction(
        this,
        point,
        node,
        event
      );

      if (existingPointAction) {
        return existingPointAction;
      }
    }

    return super.onNodePointerDown({ node, point });
  }

  onCanvasPointerLeave() {
    return handlePenCanvasPointerLeave(this);
  }

  onCanvasPointerMove(info: ToolCanvasPointerMoveInfo) {
    return handlePenCanvasPointerMove(this, info);
  }

  onActivate() {
    return startSelectedEndpointContinuationSession(this);
  }

  onDeactivate({ nextToolId = undefined }: ToolDeactivateOptions = {}) {
    const didFinish = finishAuthoringSession(this, { commit: true });
    const didClearIdleHover = clearIdleHoverTarget(this);
    const didStopEditing =
      nextToolId !== "node" && this.editor.stopPathEditing();

    return didFinish || didClearIdleHover || didStopEditing;
  }

  onPathEditingStopped() {
    return finishAuthoringSession(this, { commit: true });
  }

  onHistoryChanged() {
    return syncAuthoringSessionAfterHistoryChange(this);
  }

  onKeyDown({ event, key }: ToolKeyDownInfo) {
    if (key === "escape" || key === "enter") {
      if (this.hasActiveSession()) {
        finishAuthoringSession(this, { commit: true });
        return true;
      }

      if (key === "escape") {
        this.editor.setActiveTool("pointer");
        return true;
      }
    }

    if (this.hasActiveSession()) {
      return false;
    }

    return selectToolFromShortcut(this.editor, key, event);
  }

  beginDraftPlacement(session: PenAuthoringSession, point: Point) {
    return beginDraftPlacement(this, session, point);
  }

  cancelDraftPlacement() {
    return cancelDraftPlacement(this);
  }

  completeDraftPlacement(
    point: Point,
    options: PenPlacementUpdateOptions = {}
  ) {
    return completeDraftPlacement(this, point, options);
  }

  finishAuthoringSession(options = { commit: true }) {
    return finishAuthoringSession(this, options);
  }

  startSelectedEndpointContinuationSession() {
    return startSelectedEndpointContinuationSession(this);
  }

  startAuthoringSession(point: Point) {
    return startAuthoringSession(this, point);
  }

  startContinuationSession(
    node: PenEditableNode,
    target: PenContinuationTarget
  ) {
    return startContinuationSession(this, node, target);
  }

  clearIdleHoverTarget() {
    return clearIdleHoverTarget(this);
  }

  updateDraftPlacement(point: Point, options: PenPlacementUpdateOptions = {}) {
    return updateDraftPlacement(this, point, options);
  }
}
