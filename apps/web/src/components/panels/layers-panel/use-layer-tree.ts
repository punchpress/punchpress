import {
  useCallback,
  useLayoutEffect,
  useState,
  useMemo,
  type RefObject,
} from "react";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { PERF_SPANS } from "@/performance/telemetry";
import { layerLayout, type Density } from "./layer-layout";
import {
  DENSE_LAYER_CHILD_COUNT,
  decodeLayerRow,
  getVisibleLayerRowKeys,
} from "./layers-list-helpers";
export const useLayerTree = (
  scrollViewportRef: RefObject<HTMLDivElement | null>,
  open: boolean,
  query: string,
  density: Density,
  layerViewportHeight: number
) => {
  const editor = useEditor();
  const active = useEditorValue((e) => e.nodes.activeLayerId);
  const [collapsedGroupIds, setCollapsedGroupIds] = useState(
    () => new Set<string>()
  );
  const [expandedDenseGroupIds, setExpandedDenseGroupIds] = useState(
    () => new Set<string>()
  );

  const [pending, setPending] = useState<string | null>(null);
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
      setCollapsedGroupIds((ids) =>
        [...ancestors].some((id) => ids.has(id))
          ? new Set([...ids].filter((id) => !ancestors.has(id)))
          : ids
      );
      const dense = [...ancestors].filter(
        (id) => editor.nodes.getChildIds(id).length > DENSE_LAYER_CHILD_COUNT
      );
      if (dense.length)
        setExpandedDenseGroupIds((ids) => new Set([...ids, ...dense]));
    },
    [active, editor]
  );
  useLayoutEffect(() => {
    if (open) reveal();
  }, [open, reveal]);
  const visibleLayerRowKeys = useEditorValue(
    (editor) =>
      getVisibleLayerRowKeys(
        editor,
        collapsedGroupIds,
        expandedDenseGroupIds,
        query
      ),
    PERF_SPANS.layersSelectorVisibleNodeIds
  );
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
  const toggleCollapsedGroup = useCallback(
    (nodeId: string, options?: { defaultCollapsed?: boolean }) => {
      const update = options?.defaultCollapsed
        ? setExpandedDenseGroupIds
        : setCollapsedGroupIds;
      update((ids) => {
        const next = new Set(ids);
        if (next.has(nodeId)) next.delete(nodeId);
        else next.add(nodeId);
        return next;
      });
    },
    []
  );
  return {
    collapsedGroupIds,
    expandedDenseGroupIds,
    collapse: () => {
      setPending(null);
      setExpandedDenseGroupIds(new Set());
      setCollapsedGroupIds(
        new Set(
          editor.nodes.all
            .filter((node) => {
              const count = editor.nodes.getChildIds(node.id).length;
              return count > DENSE_LAYER_CHILD_COUNT
                ? false
                : count > 0 ||
                    (node.type === "vector" &&
                      editor.nodes.getEditableContours(node.id).length > 1);
            })
            .map((node) => node.id)
        )
      );
    },
    toggleCollapsedGroup,
    visibleLayerRows,
    offsets,
    height,
    style,
    reveal,
  };
};
