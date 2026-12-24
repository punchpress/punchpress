import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { useBeforeEveryPaint } from "@/editor-react/use-before-every-paint";
import { useEditor } from "@/editor-react/use-editor";
import { getFocusParentId } from "./layer-activation";
import type { DisclosureScope, LayerRowEntry } from "./layers-list-helpers";

export interface SelectionModifiers {
  shiftKey: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
}

export const useLayerNavigation = (
  rows: LayerRowEntry[],
  rendered: LayerRowEntry[],
  offsets: number[],
  viewport: RefObject<HTMLDivElement | null>,
  onDisclosure: (scope: DisclosureScope, open: boolean, nodeId: string) => void
) => {
  const editor = useEditor();
  const anchor = useRef<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const ids = useMemo(
    () => rows.filter((row) => row.kind === "node").map((row) => row.nodeId),
    [rows]
  );
  const select = useCallback(
    (id: string, event: SelectionModifiers) => {
      const current = editor.selection.ids;
      const additive = event.metaKey || event.ctrlKey;
      if (event.shiftKey) {
        const start =
          anchor.current && current.includes(anchor.current)
            ? anchor.current
            : current.at(-1);
        const from = start ? ids.indexOf(start) : -1;
        const to = ids.indexOf(id);
        if (from >= 0 && to >= 0) {
          anchor.current = start ?? null;
          const range = ids.slice(Math.min(from, to), Math.max(from, to) + 1);
          if (to < from) range.reverse();
          editor.nodes.selectLayerRows(
            additive ? [...new Set([...current, ...range])] : range
          );
          return true;
        }
      }
      anchor.current = id;
      if (additive) {
        editor.nodes.selectLayerRows(
          current.includes(id)
            ? current.filter((key) => key !== id)
            : [...current, id]
        );
        return true;
      }
      return false;
    },
    [ids, editor]
  );
  useBeforeEveryPaint(() => {
    if (!focus || !rendered.some((row) => row.nodeId === focus)) return;
    const button = viewport.current?.querySelector<HTMLButtonElement>(
      `[data-layer-node-id="${CSS.escape(focus)}"]`
    );
    if (!button) return;
    button.focus({ preventScroll: true });
    setFocus(null);
  });
  const onKeyDown = useCallback(
    (event: KeyboardEvent) => {
      const target = event.target;
      if (
        !(target instanceof HTMLElement) ||
        !target.dataset.layerNodeId ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey
      )
        return;
      const id = target.dataset.layerNodeId;
      const key = event.key;
      if (
        ![
          "ArrowUp",
          "ArrowDown",
          "ArrowRight",
          "ArrowLeft",
          "Home",
          "End",
        ].includes(key)
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      const i = ids.indexOf(id);
      if (i < 0) return;
      let index = i;
      const step = key === "ArrowUp" || key === "End" ? -1 : 1;
      if (key === "ArrowLeft" || key === "ArrowRight") {
        const arrow = target
          .closest("[data-layer-row-id]")
          ?.querySelector("button[aria-expanded]:not([aria-haspopup])");
        const right = key === "ArrowRight";
        if (arrow && arrow.getAttribute("aria-expanded") !== String(right)) {
          onDisclosure("single", right, id);
          return;
        }
        if (right) {
          if (!arrow || editor.nodes.get(ids[i + 1])?.parentId !== id) return;
          index++;
        } else index = ids.indexOf(editor.nodes.get(id)?.parentId ?? "");
      } else {
        index = key === "Home" ? 0 : key === "End" ? ids.length - 1 : i + step;
        while (ids[index] && editor.nodes.isLocked(ids[index])) index += step;
      }
      const next = ids[index];
      const node = editor.nodes.get(next);
      if (!node || editor.nodes.isLocked(next)) return;
      editor.selection.setFocusedGroup(getFocusParentId(node.parentId));
      if (!select(next, event)) editor.nodes.selectLayerRows([next]);
      const scroller = viewport.current;
      const row = rows.findIndex((entry) => entry.nodeId === next);
      if (scroller && row >= 0) {
        if (offsets[row] < scroller.scrollTop)
          scroller.scrollTop = offsets[row];
        else if (offsets[row + 1] > scroller.scrollTop + scroller.clientHeight)
          scroller.scrollTop = offsets[row + 1] - scroller.clientHeight;
      }
      setFocus(next);
    },
    [ids, editor, select, onDisclosure, viewport, rows, offsets]
  );
  return useMemo(() => ({ select, onKeyDown }), [select, onKeyDown]);
};
