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
  const [expanded, setExpanded] = useState(() => new Map<string, boolean>());
  const pendingRevealRef = useRef<string | null>(null);
  const visibleRowsCacheRef = useRef<{
    expanded: ReadonlyMap<string, boolean>;
    keys: string[];
    nodes: unknown;
    query: LayerQuery | null;
  } | null>(null);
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
  const rowIndexById = useMemo(() => {
    const map = new Map<string, number>();
    for (let index = 0; index < visibleLayerRows.length; index += 1) {
      const row = visibleLayerRows[index];
      if (row.kind === "node") {
        map.set(row.nodeId, index);
      }
    }
    return map;
  }, [visibleLayerRows]);
  const { offsets, height, style } = useMemo(
    () => layerLayout(visibleLayerRows, density),
    [visibleLayerRows, density]
  );

  const layoutStateRef = useRef({
    expanded,
    layerViewportHeight,
    offsets,
    open,
    query,
    rowIndexById,
  });
  layoutStateRef.current = {
    expanded,
    layerViewportHeight,
    offsets,
    open,
    query,
    rowIndexById,
  };

  const scrollRowIntoView = useCallback(
    (nodeId: string) => {
      const {
        layerViewportHeight: vpHeight,
        offsets: curOffsets,
        open: isOpen,
        query: curQuery,
        rowIndexById: indexMap,
      } = layoutStateRef.current;
      const viewport = scrollViewportRef.current;
      if (!isOpen || !viewport || !vpHeight || curQuery) return false;
      const index = indexMap.get(nodeId);
      if (index === undefined) return false;
      if (curOffsets[index] < viewport.scrollTop) {
        viewport.scrollTop = curOffsets[index];
      } else if (curOffsets[index + 1] > viewport.scrollTop + vpHeight) {
        viewport.scrollTop = curOffsets[index + 1] - vpHeight;
      }
      return true;
    },
    [scrollViewportRef]
  );

  const reveal = useCallback(
    (nodeId = editor.nodes.activeLayerId) => {
      if (!nodeId) return;
      const ancestors: string[] = [];
      let node = editor.nodes.get(nodeId);
      while (node) {
        node = editor.nodes.get(node.parentId);
        if (node) ancestors.push(node.id);
      }

      const hidden = ancestors.filter(
        (id) =>
          !isLayerExpanded(
            layoutStateRef.current.expanded,
            id,
            editor.nodes.getChildIds(id).length
          )
      );

      if (hidden.length > 0) {
        pendingRevealRef.current = nodeId;
        setExpanded((current) => {
          const next = new Map(current);
          for (const id of hidden) next.set(id, true);
          return next;
        });
        return;
      }

      if (!scrollRowIntoView(nodeId)) {
        pendingRevealRef.current = nodeId;
      } else {
        pendingRevealRef.current = null;
      }
    },
    [editor, scrollRowIntoView]
  );

  useLayoutEffect(() => {
    if (!open) return;
    let lastActiveId = editor.nodes.activeLayerId;
    if (lastActiveId) {
      reveal(lastActiveId);
    }

    let cancelled = false;
    let revealQueued = false;
    const unsubscribe = editor.sessionStore.subscribe(() => {
      if (revealQueued) return;
      revealQueued = true;
      queueMicrotask(() => {
        revealQueued = false;
        if (cancelled) return;
        const nextActiveId = editor.nodes.activeLayerId;
        if (nextActiveId === lastActiveId) return;
        lastActiveId = nextActiveId;
        if (nextActiveId) {
          reveal(nextActiveId);
        }
      });
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [editor, open, reveal]);

  useLayoutEffect(() => {
    const pending = pendingRevealRef.current;
    const viewport = scrollViewportRef.current;
    if (!(pending && open && viewport && layerViewportHeight) || query) return;
    const index = rowIndexById.get(pending);
    if (index === undefined) return;
    pendingRevealRef.current = null;
    if (offsets[index] < viewport.scrollTop) {
      viewport.scrollTop = offsets[index];
    } else if (offsets[index + 1] > viewport.scrollTop + layerViewportHeight) {
      viewport.scrollTop = offsets[index + 1] - layerViewportHeight;
    }
  }, [
    offsets,
    rowIndexById,
    layerViewportHeight,
    open,
    query,
    scrollViewportRef,
  ]);

  useLayoutEffect(() => {
    if (query && scrollViewportRef.current)
      scrollViewportRef.current.scrollTop = 0;
  }, [query, scrollViewportRef]);

  const setDisclosure = useCallback(
    (scope: DisclosureScope, openGroup: boolean, nodeId?: string) => {
      pendingRevealRef.current = null;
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

  const collapse = useCallback(
    () => setDisclosure("all", false),
    [setDisclosure]
  );

  return {
    collapse,
    expanded,
    height,
    offsets,
    onDisclosure: setDisclosure,
    reveal,
    rowIndexById,
    style,
    visibleLayerRows,
  };
};
