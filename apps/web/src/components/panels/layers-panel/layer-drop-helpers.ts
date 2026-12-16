import type { Editor } from "@punchpress/engine";
import { locateRowIndex } from "./layer-layout";
import type { LayerRowEntry } from "./layers-list-helpers";

export const ACTIVATION_DISTANCE_PX = 5;
export const AUTO_EXPAND_DELAY_MS = 550;
const AUTO_SCROLL_EDGE_RATIO = 0.05;
const AUTO_SCROLL_MAX_STEP_PX = 14;

export type DropPlan = ReturnType<Editor["nodes"]["getLayerDrop"]>;
export type LayerMove = Parameters<Editor["nodes"]["getLayerDrop"]>[0];

export interface ActiveLayerDrag {
  activeId: string;
  height: number;
  initialLeft: number;
  initialTop: number;
  width: number;
}

export interface PendingDragSession {
  activated: boolean;
  activeId: string;
  cancel: () => void;
  clientX: number;
  clientY: number;
  initialLeft: number;
  initialTop: number;
  lastMove: LayerMove | null;
  listOffsetTop: number;
  pointerId: number;
  rowHeight: number;
  rowWidth: number;
  startX: number;
  startY: number;
  viewportRect: DOMRect | null;
}

export const getAutoScrollDelta = (clientY: number, vpRect: DOMRect) => {
  const edge = Math.max(16, vpRect.height * AUTO_SCROLL_EDGE_RATIO);
  if (clientY < vpRect.top + edge) {
    const ratio = Math.min(
      1,
      Math.max(0, (vpRect.top + edge - clientY) / edge)
    );
    return -Math.max(2, ratio * AUTO_SCROLL_MAX_STEP_PX);
  }
  if (clientY > vpRect.bottom - edge) {
    const ratio = Math.min(
      1,
      Math.max(0, (clientY - (vpRect.bottom - edge)) / edge)
    );
    return Math.max(2, ratio * AUTO_SCROLL_MAX_STEP_PX);
  }
  return 0;
};

export const suppressNextClick = () => {
  const swallow = (clickEvent: MouseEvent) => {
    clickEvent.preventDefault();
    clickEvent.stopPropagation();
  };
  window.addEventListener("click", swallow, { capture: true, once: true });
  window.setTimeout(() => {
    window.removeEventListener("click", swallow, true);
  }, 0);
};

export const resolveDragHit = ({
  clientX,
  clientY,
  editor,
  offsets,
  rows,
  scrollEl,
  session,
}: {
  clientX: number;
  clientY: number;
  editor: Editor;
  offsets: number[];
  rows: LayerRowEntry[];
  scrollEl: HTMLDivElement;
  session: PendingDragSession;
}): { move: LayerMove | null; plan: DropPlan } => {
  const vpRect = session.viewportRect;
  if (
    !vpRect ||
    clientX < vpRect.left ||
    clientX > vpRect.right ||
    clientY < vpRect.top ||
    clientY > vpRect.bottom
  ) {
    return { move: null, plan: null };
  }

  const contentY =
    clientY - vpRect.top + scrollEl.scrollTop - session.listOffsetTop;
  const index = locateRowIndex(offsets, contentY);
  const row = index >= 0 ? rows[index] : undefined;
  if (!row || row.kind !== "node" || row.nodeId === session.activeId) {
    return { move: null, plan: null };
  }

  const rowTop = offsets[index];
  const fraction =
    (contentY - rowTop) / Math.max(1, offsets[index + 1] - rowTop);
  const move: LayerMove = {
    activeId: session.activeId,
    fraction,
    overId: row.nodeId,
  };
  const plan = editor.nodes.getLayerDrop(move);
  return { move: plan ? move : null, plan };
};

export const findDraggableRow = (target: EventTarget | null) => {
  if (!(target instanceof Element)) return null;
  if (
    target.closest(
      "input, textarea, [draggable='true'], [data-layer-eye], [data-layer-alt-action]"
    )
  )
    return null;

  const rowEl = target.closest<HTMLElement>("[data-layer-row-id]");
  const nodeId = rowEl?.dataset.layerRowId;
  if (
    !rowEl ||
    !nodeId ||
    rowEl.hasAttribute("data-locked") ||
    rowEl.hasAttribute("data-renaming")
  )
    return null;

  return { nodeId, rowEl };
};
