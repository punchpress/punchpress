import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { PERF_SPANS } from "@/performance/telemetry";
import type { LayerQuery } from "./layer-filter";
import { layerLayout, type Density } from "./layer-layout";
import {
  disclosureTargets,
  type DisclosureScope,
  isLayerExpanded,
  decodeLayerRow,
  getVisibleLayerRowKeys,
} from "./layers-list-helpers";

const EMPTY_ROW_KEYS: string[] = [];

export const useLayerTree = (
  scrollViewportRef: RefObject<HTMLDivElement | null>,
  open: boolean,
  query: LayerQuery | null,
  density: Density,
  layerViewportHeight: number
) => {
  const editor = useEditor();
  const active = useEditorValue((e) => e.nodes.activeLayerId);
  const [expanded, setExpanded] = useState(() => new Map<string, boolean>());
  const [pending, setPending] = useState<string | null>(null);
  const visibleRowsCacheRef = useRef<{
    expanded: ReadonlyMap<string, boolean>;
    keys: string[];
    nodes: unknown;
    query: LayerQuery | null;
  } | null>(null);
  const reveal = useCallback(
    (nodeId = active) => {
      if (!nodeId) return;
      setPending(nodeId);
      const ancestors = new Set<string>();
      let node = editor.nodes.get(nodeId);
      while (node) {
        node = editor.nodes.get(node.parentId);
        if (node) ancestors.add(node.id);
      }
      if (!ancestors.size) return;
      setExpanded((current) => {
        const hidden = [...ancestors].filter(
          (id) =>
            !isLayerExpanded(current, id, editor.nodes.getChildIds(id).length)
        );
        if (!hidden.length) return current;
        const next = new Map(current);
        for (const id of hidden) next.set(id, true);
        return next;
      });
    },
    [active, editor]
  );
  useLayoutEffect(() => {
    if (open) reveal();
  }, [open, reveal]);
  const visibleLayerRowKeys = useEditorValue((activeEditor, state) => {
    if (!open) {
      return EMPTY_ROW_KEYS;
    }

    const cached = visibleRowsCacheRef.current;

    if (
      cached &&
      cached.nodes === state.nodes &&
      cached.expanded === expanded &&
      cached.query === query
    ) {
      return cached.keys;
    }

    const keys = getVisibleLayerRowKeys(activeEditor, expanded, query);
    visibleRowsCacheRef.current = {
      expanded,
      keys,
      nodes: state.nodes,
      query,
    };

    return keys;
  }, PERF_SPANS.layersSelectorVisibleNodeIds);
  const visibleLayerRows = useMemo(
    () => visibleLayerRowKeys.map(decodeLayerRow),
    [visibleLayerRowKeys]
  );
  const { offsets, height, style } = useMemo(
    () => layerLayout(visibleLayerRows, density),
    [visibleLayerRows, density]
  );
  useLayoutEffect(() => {
    if (!open) return;
    const viewport = scrollViewportRef.current;
    if (!viewport || !pending || !layerViewportHeight || query) return;
    const i = visibleLayerRows.findIndex((row) => row.nodeId === pending);
    if (i < 0) return;
    setPending(null);
    if (offsets[i] < viewport.scrollTop) viewport.scrollTop = offsets[i];
    else if (offsets[i + 1] > viewport.scrollTop + layerViewportHeight)
      viewport.scrollTop = offsets[i + 1] - layerViewportHeight;
  }, [
    visibleLayerRows,
    offsets,
    pending,
    query,
    layerViewportHeight,
    open,
    scrollViewportRef,
  ]);
  useLayoutEffect(() => {
    if (query && scrollViewportRef.current)
      scrollViewportRef.current.scrollTop = 0;
  }, [query, scrollViewportRef]);
  const setDisclosure = useCallback(
    (scope: DisclosureScope, openGroup: boolean, nodeId?: string) => {
      setPending(null);
      const targets = disclosureTargets(editor, scope, nodeId);
      setExpanded((current) => {
        const next =
          scope === "all" ? new Map<string, boolean>() : new Map(current);
        for (const id of targets) next.set(id, openGroup);
        return next;
      });
    },
    [editor]
  );
  return {
    expanded,
    collapse: () => setDisclosure("all", false),
    onDisclosure: setDisclosure,
    visibleLayerRows,
    offsets,
    height,
    style,
    reveal,
  };
};
