import type { Editor } from "@punchpress/engine";
import { useLayoutEffect, useState, type RefObject } from "react";
import { useEditor } from "@/editor-react/use-editor";
import { isLayerExpanded, type DisclosureScope } from "./layers-list-helpers";
import { useLayerLanding } from "./use-layer-landing";
export const useLayerDrop = (
  viewport: RefObject<HTMLDivElement | null>,
  expanded: ReadonlyMap<string, boolean>,
  onDisclosure: (scope: DisclosureScope, open: boolean, nodeId: string) => void,
  reveal: (id: string) => void
) => {
  const editor = useEditor();
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = activeId !== null;
  const { ghost, capture } = useLayerLanding(viewport, active);
  const [drop, setDrop] =
    useState<ReturnType<Editor["nodes"]["getLayerDrop"]>>(null);
  const inside = drop?.position === "inside" ? drop.overId : null;
  useLayoutEffect(() => {
    if (
      !inside ||
      isLayerExpanded(expanded, inside, editor.nodes.getChildIds(inside).length)
    )
      return;
    const timer = window.setTimeout(() => {
      capture("expand");
      onDisclosure("single", true, inside);
    }, 550);
    return () => window.clearTimeout(timer);
  }, [inside, expanded, editor, onDisclosure, capture]);
  type Move = Parameters<Editor["nodes"]["getLayerDrop"]>[0];
  return {
    active,
    movingSelection: activeId !== null && editor.selection.isSelected(activeId),
    ghost,
    drop,
    handlers: {
      onDropPreview: (move: Move | null) => {
        const next = move ? editor.nodes.getLayerDrop(move) : null;
        setDrop((prev) =>
          prev?.overId === next?.overId && prev?.position === next?.position
            ? prev
            : next
        );
      },
      onMove: (move: Move) => {
        const target = editor.nodes.moveLayers(move);
        if (
          target?.position === "inside" &&
          editor.nodes.get(target.activeId)?.parentId === target.parentId
        )
          reveal(target.activeId);
      },
      onReorderStart: setActiveId,
      onReorderEnd: () => {
        capture("release");
        setActiveId(null);
        setDrop(null);
      },
    },
  };
};
