import type {
  Editor,
  PreviewPresentationPlan,
  PreviewTarget,
} from "@punchpress/engine";
import { incrementPerfCounter, PERF_COUNTERS } from "@/performance/telemetry";
import type { PlacementState } from "./durable-placement";
import { getPresentationElement } from "./presentation-elements";
import { applyShellPreview, getShellPreviewKey } from "./shell-preview";
import {
  getNodeShellState,
  getPlacementElements,
  type NodeShellState,
  type PlacementElements,
} from "./shell-state";

interface ShellEntry {
  elements: PlacementElements;
  nodeId: string;
  shellState: NodeShellState;
}

export interface PreviewSession {
  isRasterResize: boolean;
  lastKey: string | null;
  layers: HTMLElement[];
  pending: PreviewTarget[];
  plan: PreviewPresentationPlan;
  shellNodeIds: Set<string>;
  shells: ShellEntry[];
}

export const beginPreviewSession = (
  plan: PreviewPresentationPlan
): PreviewSession => {
  incrementPerfCounter(
    PERF_COUNTERS.renderPlacementPreviewRoots,
    plan.targets.length
  );

  return {
    isRasterResize: false,
    lastKey: null,
    layers: [],
    pending: [...plan.targets],
    plan,
    shellNodeIds: new Set(
      plan.targets
        .filter((target) => target.kind !== "layer")
        .map((target) => target.nodeId)
    ),
    shells: [],
  };
};

export const continuePreviewSession = (
  session: PreviewSession,
  plan: PreviewPresentationPlan
) => {
  if (session.plan === plan) {
    return true;
  }

  const { targets } = session.plan;

  if (
    targets.length !== plan.targets.length ||
    targets.some((target, position) => {
      const next = plan.targets[position];

      return target.kind !== next.kind || target.nodeId !== next.nodeId;
    })
  ) {
    return false;
  }

  session.plan = plan;

  return true;
};

export const applyPreviewSession = (
  editor: Editor,
  session: PreviewSession,
  preview: NonNullable<Editor["selection"]["preview"]["drag"]>,
  placementState: PlacementState
) => {
  const key = getShellPreviewKey(preview);
  const joined = session.pending.length
    ? joinPendingTargets(editor, session, placementState)
    : false;

  if (session.lastKey === key && !joined) {
    return false;
  }

  session.isRasterResize = Boolean(
    preview.resize?.frame &&
    session.shells.some(
      ({ nodeId }) => editor.nodes.get(nodeId)?.type === "image"
    )
  );
  const delta = preview.delta || { x: 0, y: 0 };
  const translate = `translate(${delta.x || 0}px, ${delta.y || 0}px)`;

  for (const element of session.layers) {
    element.style.transform = translate;
  }

  for (const entry of session.shells) {
    applyShellPreview(entry.elements, entry.shellState, preview);
  }

  session.lastKey = key;
  incrementPerfCounter(
    PERF_COUNTERS.renderPlacementPreviewWrites,
    session.layers.length + session.shells.length
  );

  return true;
};

export const endPreviewSession = (session: PreviewSession) => {
  for (const element of session.layers) {
    element.style.transform = "";
    element.style.willChange = "";
  }

  for (const { elements } of session.shells) {
    elements.shellElement.style.willChange = "";
  }
};

const joinPendingTargets = (
  editor: Editor,
  session: PreviewSession,
  placementState: PlacementState
) => {
  const pending: PreviewTarget[] = [];

  for (const target of session.pending) {
    if (target.kind === "layer") {
      const element = getPresentationElement(editor, target.nodeId);

      if (element) {
        element.style.willChange = "transform";
        session.layers.push(element);
      } else {
        pending.push(target);
      }

      continue;
    }

    const elements = getPlacementElements(editor, target.nodeId);
    const shellState =
      placementState.shellStates.get(target.nodeId) ||
      getNodeShellState(editor, target.nodeId);

    if (elements && shellState) {
      elements.shellElement.style.willChange = "transform";
      session.shells.push({ elements, nodeId: target.nodeId, shellState });
    } else {
      pending.push(target);
    }
  }

  const joined = pending.length < session.pending.length;

  session.pending = pending;

  return joined;
};
