import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useCallback,
  useRef,
  useState,
} from "react";
import { useAppliedValue } from "@/editor-react/use-applied-value";
import { useEditor } from "@/editor-react/use-editor";
import { useDelayedAction } from "@/platform/use-delayed-action";
import { useUnmount } from "@/platform/use-unmount";
import {
  ACTIVATION_DISTANCE_PX,
  type ActiveLayerDrag,
  AUTO_EXPAND_DELAY_MS,
  type DropPlan,
  findDraggableRow,
  getAutoScrollDelta,
  type PendingDragSession,
  resolveDragHit,
  suppressNextClick,
} from "./layer-drop-helpers";
import {
  type DisclosureScope,
  isLayerExpanded,
  type LayerRowEntry,
} from "./layers-list-helpers";
import { useLayerLanding } from "./use-layer-landing";

export type { ActiveLayerDrag };

export const useLayerDrop = ({
  disabled,
  expanded,
  listRef,
  offsets,
  onActivate,
  onDisclosure,
  reveal,
  rows,
  viewport,
}: {
  disabled: boolean;
  expanded: ReadonlyMap<string, boolean>;
  listRef: RefObject<HTMLDivElement | null>;
  offsets: number[];
  onActivate: () => void;
  onDisclosure: (scope: DisclosureScope, open: boolean, nodeId: string) => void;
  reveal: (id: string) => void;
  rows: LayerRowEntry[];
  viewport: RefObject<HTMLDivElement | null>;
}) => {
  const editor = useEditor();
  const [activeDrag, setActiveDrag] = useState<ActiveLayerDrag | null>(null);
  const [drop, setDrop] = useState<DropPlan>(null);
  const activeId = activeDrag?.activeId ?? null;
  const active = activeId !== null;
  const { ghost, capture } = useLayerLanding(viewport, active);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const sessionRef = useRef<PendingDragSession | null>(null);
  const latestRef = useRef({
    disabled,
    editor,
    offsets,
    onActivate,
    reveal,
    rows,
  });
  latestRef.current = { disabled, editor, offsets, onActivate, reveal, rows };

  useUnmount(() => sessionRef.current?.cancel());

  const inside = drop?.position === "inside" ? drop.overId : null;
  const collapsedTarget =
    inside &&
    !isLayerExpanded(expanded, inside, editor.nodes.getChildIds(inside).length)
      ? inside
      : null;
  useDelayedAction(collapsedTarget, AUTO_EXPAND_DELAY_MS, (nodeId) => {
    capture("expand");
    onDisclosure("single", true, nodeId);
  });

  useAppliedValue(activeDrag, () => {
    const session = sessionRef.current;
    const overlay = overlayRef.current;
    if (!(activeDrag && session?.activated && overlay)) return;
    overlay.style.transform = `translate3d(${session.clientX - session.startX}px, ${session.clientY - session.startY}px, 0)`;
  });

  const computeDrop = useCallback(
    (session: PendingDragSession) => {
      const scrollEl = viewport.current;
      if (!scrollEl) return;
      const {
        editor: ed,
        offsets: curOffsets,
        rows: curRows,
      } = latestRef.current;
      const { move, plan } = resolveDragHit({
        clientX: session.clientX,
        clientY: session.clientY,
        editor: ed,
        offsets: curOffsets,
        rows: curRows,
        scrollEl,
        session,
      });
      session.lastMove = move;
      setDrop((prev) =>
        prev?.overId === plan?.overId && prev?.position === plan?.position
          ? prev
          : plan
      );
    },
    [viewport]
  );

  const onListPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (latestRef.current.disabled || event.button !== 0) return;
      const hit = findDraggableRow(event.target);
      if (!hit) return;

      sessionRef.current?.cancel();
      const rowRect = hit.rowEl.getBoundingClientRect();
      let autoScrollRaf = 0;

      const cleanup = () => {
        if (autoScrollRaf) {
          window.cancelAnimationFrame(autoScrollRaf);
          autoScrollRaf = 0;
        }
        window.removeEventListener("blur", cancel);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerCancel);
        window.removeEventListener("keydown", onKeyDown, true);
        if (sessionRef.current === session) sessionRef.current = null;
      };

      const session: PendingDragSession = {
        activated: false,
        activeId: hit.nodeId,
        cancel: cleanup,
        clientX: event.clientX,
        clientY: event.clientY,
        initialLeft: rowRect.left,
        initialTop: rowRect.top,
        lastMove: null,
        listOffsetTop: 0,
        pointerId: event.pointerId,
        rowHeight: rowRect.height,
        rowWidth: rowRect.width,
        startX: event.clientX,
        startY: event.clientY,
        viewportRect: null,
      };
      sessionRef.current = session;

      const tickAutoScroll = () => {
        autoScrollRaf = 0;
        if (sessionRef.current !== session || !session.activated) return;
        const scrollEl = viewport.current;
        const vpRect = session.viewportRect;
        if (!(scrollEl && vpRect)) return;
        const delta = getAutoScrollDelta(session.clientY, vpRect);
        if (delta === 0) return;
        const before = scrollEl.scrollTop;
        scrollEl.scrollTop = before + delta;
        if (scrollEl.scrollTop !== before) computeDrop(session);
        autoScrollRaf = window.requestAnimationFrame(tickAutoScroll);
      };

      const finish = (commit: boolean) => {
        const wasActivated = session.activated;
        const finalMove = session.lastMove;
        cleanup();
        if (!wasActivated) return;
        suppressNextClick();
        if (commit && finalMove) {
          capture("release");
          const { editor: ed, reveal: revealNode } = latestRef.current;
          const target = ed.nodes.moveLayers(finalMove);
          if (
            target?.position === "inside" &&
            ed.nodes.get(target.activeId)?.parentId === target.parentId
          ) {
            revealNode(target.activeId);
          }
        }
        setActiveDrag(null);
        setDrop(null);
      };

      const onPointerMove = (moveEvent: PointerEvent) => {
        if (moveEvent.pointerId !== session.pointerId) return;
        session.clientX = moveEvent.clientX;
        session.clientY = moveEvent.clientY;
        if (!session.activated) {
          if (
            Math.hypot(
              moveEvent.clientX - session.startX,
              moveEvent.clientY - session.startY
            ) < ACTIVATION_DISTANCE_PX
          )
            return;
          const scrollEl = viewport.current;
          const listEl = listRef.current;
          if (!(scrollEl && listEl)) {
            cleanup();
            return;
          }
          session.activated = true;
          session.viewportRect = scrollEl.getBoundingClientRect();
          session.listOffsetTop =
            listEl.getBoundingClientRect().top +
            scrollEl.scrollTop -
            session.viewportRect.top;
          latestRef.current.editor.selection.setHoveredNode(null);
          latestRef.current.onActivate();
          setActiveDrag({
            activeId: session.activeId,
            height: session.rowHeight,
            initialLeft: session.initialLeft,
            initialTop: session.initialTop,
            width: session.rowWidth,
          });
        }
        if (overlayRef.current) {
          overlayRef.current.style.transform = `translate3d(${session.clientX - session.startX}px, ${session.clientY - session.startY}px, 0)`;
        }
        computeDrop(session);
        if (
          session.viewportRect &&
          !autoScrollRaf &&
          getAutoScrollDelta(session.clientY, session.viewportRect) !== 0
        ) {
          autoScrollRaf = window.requestAnimationFrame(tickAutoScroll);
        }
      };

      const onPointerUp = (upEvent: PointerEvent) => {
        if (upEvent.pointerId === session.pointerId) finish(true);
      };
      const cancel = () => finish(false);
      const onPointerCancel = (cancelEvent: PointerEvent) => {
        if (cancelEvent.pointerId === session.pointerId) cancel();
      };
      const onKeyDown = (keyEvent: KeyboardEvent) => {
        if (keyEvent.key !== "Escape" || !session.activated) return;
        keyEvent.preventDefault();
        keyEvent.stopPropagation();
        cancel();
      };

      window.addEventListener("blur", cancel);
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", onPointerCancel);
      window.addEventListener("keydown", onKeyDown, true);
    },
    [capture, computeDrop, listRef, viewport]
  );

  return {
    active,
    activeDrag,
    activeId,
    drop,
    ghost,
    movingSelection: activeId !== null && editor.selection.isSelected(activeId),
    onListPointerDown,
    overlayRef,
  };
};
