import type { Editor } from "@punchpress/engine";
import { useLayoutEffect, useRef, type PointerEvent } from "react";
import { useEditor } from "@/editor-react/use-editor";
import { useWindowEvent } from "@/platform/use-window-event";
import type { LayerRowEntry } from "./layers-list-helpers";

interface Stroke {
  pointer: number;
  last: string;
  gesture: ReturnType<Editor["nodes"]["beginVisibilityPaint"]>;
}

export const useLayerVisibility = (rows: LayerRowEntry[]) => {
  const editor = useEditor();
  const stroke = useRef<Stroke | null>(null);
  const finish = (cancel = false) => {
    stroke.current?.gesture.finish(cancel);
    stroke.current = null;
  };
  useLayoutEffect(
    () => () => {
      stroke.current?.gesture.finish();
      stroke.current = null;
    },
    []
  );
  useWindowEvent(
    "pointerup",
    (event) => {
      if (event.pointerId === stroke.current?.pointer) finish();
    },
    true
  );
  useWindowEvent(
    "pointercancel",
    (event) => {
      if (event.pointerId === stroke.current?.pointer) finish(true);
    },
    true
  );
  useWindowEvent("blur", () => finish());
  const start = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || event.altKey || stroke.current) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const eye = target.closest<HTMLElement>("[data-layer-eye]");
    const id = eye?.dataset.layerEye;
    if (!id) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    stroke.current = {
      pointer: event.pointerId,
      last: id,
      gesture: editor.nodes.beginVisibilityPaint(id),
    };
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const active = stroke.current;
    if (!active || event.pointerId !== active.pointer) return;
    const eye = event.currentTarget.ownerDocument
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>("[data-layer-eye]");
    const id = eye?.dataset.layerEye;
    if (!eye || !event.currentTarget.contains(eye) || !id || id === active.last)
      return;
    const from = rows.findIndex((row) => row.nodeId === active.last);
    const to = rows.findIndex((row) => row.nodeId === id);
    if (to < 0) return;
    const crossed =
      from < 0
        ? [id]
        : rows
            .slice(Math.min(from, to), Math.max(from, to) + 1)
            .filter((row) => row.kind === "node")
            .map((row) => row.nodeId);
    active.gesture.paint(crossed);
    active.last = id;
  };
  return { onPointerDownCapture: start, onPointerMove: move };
};
