import { PERF_COUNTERS, PERF_SPANS } from "@punchpress/engine";
import {
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { PlusIcon } from "@/components/icons/editing";
import { Icon } from "@/components/icons/icon";
import { LayersIcon } from "@/components/icons/layers";
import { ChevronDownIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SortableList } from "@/components/ui/sortable-list";
import { cn } from "@/lib/utils";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { useContainer } from "../../../embed/container-context";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { LayerContourListRow } from "./layer-contour-list-row";
import { LayerTreeDragGhost } from "./layer-tree-drag-ghost";
import { LayerTreeRow } from "./layer-tree-row";
import {
  decodeLayerRow,
  getVirtualLayerRange,
  getVisibleLayerRowKeys,
  moveLayerNode,
} from "./layers-list-helpers";

const LAYERS_PANEL_CHROME_HEIGHT = 70;
// The sidebar slot (pane container tokens) minus the menu and header rows.
// A layout that hosts the list elsewhere sets `--layers-list-max-height`.
const LAYERS_PANEL_LIST_MAX_HEIGHT = `var(--layers-list-max-height, calc(100cqh - var(--pane-top) - var(--pane-bottom) - ${LAYERS_PANEL_CHROME_HEIGHT}px))`;

// Virtualization needs the row pitch in pixels; layout reads the token itself.
const readLayerRowHeight = (container: HTMLElement) => {
  return Number.parseFloat(
    getComputedStyle(container).getPropertyValue("--layer-row-height")
  );
};

const getLayerRowsHeight = (rowCount: number) => {
  return `calc(${rowCount} * var(--layer-row-height))`;
};

// Rows plus the list's bottom padding (`pb-1`); the empty state is one row.
const getLayerListHeight = (visibleLayerCount: number) => {
  return `calc(${getLayerRowsHeight(Math.max(1, visibleLayerCount))} + var(--spacing))`;
};

interface LayersListProps {
  // Collapses the list to its header, like an inspector section.
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

// The Layers header and the virtualized, sortable layer tree.
export const LayersList = ({ onOpenChange, open }: LayersListProps) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelLayers);
  const editor = useEditor();
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const [isLayerPointerInside, setIsLayerPointerInside] = useState(false);
  const [isLayerReorderActive, setIsLayerReorderActive] = useState(false);
  const [layerScrollTop, setLayerScrollTop] = useState(0);
  const [layerViewportHeight, setLayerViewportHeight] = useState(0);
  const container = useContainer();
  const [layerRowHeight] = useState(() => readLayerRowHeight(container));
  const [collapsedGroupIds, setCollapsedGroupIds] = useState(
    () => new Set<string>()
  );
  const [expandedDenseGroupIds, setExpandedDenseGroupIds] = useState(
    () => new Set<string>()
  );
  const layerNodeIds = useEditorValue(
    (editor) => editor.layerNodeIds,
    PERF_SPANS.layersSelectorNodeIds
  );
  const isCanvasSelectionDragging = useEditorValue((_, state) => {
    return state.isSelectionDragging;
  }, PERF_SPANS.layersSelectorDragging);
  const visibleLayerRowKeys = useEditorValue((editor) => {
    return getVisibleLayerRowKeys(
      editor,
      collapsedGroupIds,
      expandedDenseGroupIds
    );
  }, PERF_SPANS.layersSelectorVisibleNodeIds);
  const visibleLayerRows = useMemo(
    () => visibleLayerRowKeys.map(decodeLayerRow),
    [visibleLayerRowKeys]
  );
  const layerListHeight = getLayerListHeight(
    layerNodeIds.length > 0 ? visibleLayerRows.length : 1
  );
  const isLayerSortingEnabled =
    !isCanvasSelectionDragging &&
    (isLayerPointerInside || isLayerReorderActive);
  const toggleCollapsedGroup = useCallback(
    (nodeId: string, options?: { defaultCollapsed?: boolean }) => {
      if (options?.defaultCollapsed) {
        setExpandedDenseGroupIds((currentExpandedGroupIds) => {
          const nextExpandedGroupIds = new Set(currentExpandedGroupIds);

          if (nextExpandedGroupIds.has(nodeId)) {
            nextExpandedGroupIds.delete(nodeId);
          } else {
            nextExpandedGroupIds.add(nodeId);
          }

          return nextExpandedGroupIds;
        });
        return;
      }

      setCollapsedGroupIds((currentCollapsedGroupIds) => {
        const nextCollapsedGroupIds = new Set(currentCollapsedGroupIds);

        if (nextCollapsedGroupIds.has(nodeId)) {
          nextCollapsedGroupIds.delete(nodeId);
        } else {
          nextCollapsedGroupIds.add(nodeId);
        }

        return nextCollapsedGroupIds;
      });
    },
    []
  );
  const { endIndex, startIndex } = getVirtualLayerRange({
    rowCount: visibleLayerRows.length,
    rowHeight: layerRowHeight,
    scrollTop: layerScrollTop,
    viewportHeight: layerViewportHeight,
  });
  const renderedLayerRows = visibleLayerRows.slice(startIndex, endIndex);
  const isRenderedLayerSortingEnabled =
    isLayerSortingEnabled &&
    renderedLayerRows.every((row) => row.kind === "node");
  const renderedLayerNodeIds = renderedLayerRows
    .filter((row) => row.kind === "node")
    .map((row) => row.nodeId);
  const virtualBottomRowCount = Math.max(0, visibleLayerRows.length - endIndex);
  const layerRows = renderedLayerRows.map((row) => {
    if (row.kind === "contour") {
      return (
        <LayerContourListRow
          contourIndex={row.contourIndex}
          depth={row.depth}
          key={`${row.nodeId}:contour:${row.contourIndex}`}
          nodeId={row.nodeId}
        />
      );
    }

    return (
      <LayerTreeRow
        collapsedGroupIds={collapsedGroupIds}
        depth={row.depth}
        expandedDenseGroupIds={expandedDenseGroupIds}
        key={row.nodeId}
        nodeId={row.nodeId}
        onToggleCollapse={toggleCollapsedGroup}
        sortable={isRenderedLayerSortingEnabled}
      />
    );
  });

  useLayoutEffect(() => {
    const viewportElement = scrollViewportRef.current;

    if (!viewportElement) {
      return;
    }

    const updateViewportHeight = () => {
      setLayerViewportHeight(viewportElement.clientHeight);
    };

    updateViewportHeight();

    const resizeObserver = new ResizeObserver(updateViewportHeight);
    resizeObserver.observe(viewportElement);

    return () => {
      resizeObserver.disconnect();
    };
  }, []);
  let layerListContent: ReactNode = (
    <div className="text-muted-foreground flex h-(--layer-row-height) items-center px-(--menu-item-px) text-(length:--chrome-text-sm)">
      No layers yet.
    </div>
  );

  if (layerNodeIds.length > 0) {
    layerListContent = isRenderedLayerSortingEnabled ? (
      <SortableList
        items={renderedLayerNodeIds}
        onMove={({ activeId, overId }) =>
          moveLayerNode(editor, activeId, overId)
        }
        onReorderEnd={() => setIsLayerReorderActive(false)}
        onReorderStart={() => setIsLayerReorderActive(true)}
        renderDragOverlay={(nodeId) => <LayerTreeDragGhost nodeId={nodeId} />}
      >
        {layerRows}
      </SortableList>
    ) : (
      layerRows
    );
  }

  return (
    <>
      <div className="flex h-(--panel-heading-height) shrink-0 items-center justify-between ps-2.5 pe-2">
        <h2>
          <button
            aria-expanded={open}
            className="flex items-center gap-1.5 text-(length:--chrome-text) font-semibold"
            onClick={() => onOpenChange(!open)}
            type="button"
          >
            <Icon icon={LayersIcon} size={15} strokeWidth={1.7} /> Layers
            <Icon
              className={cn("opacity-60", !open && "-rotate-90")}
              icon={ChevronDownIcon}
              size={12}
              strokeWidth={2}
            />
          </button>
        </h2>
        <Button
          aria-label="New layer"
          onClick={() => editor.addEmptyLayer()}
          size="icon-field"
          title="New layer"
          type="button"
          variant="ghost"
        >
          <PlusIcon strokeWidth={2} />
        </Button>
      </div>

      {open ? (
        <ScrollArea
          className="min-h-0"
          onPointerEnter={() => setIsLayerPointerInside(true)}
          onPointerLeave={() => setIsLayerPointerInside(false)}
          onViewportScroll={(event) => {
            setLayerScrollTop(event.currentTarget.scrollTop);
          }}
          scrollbarGutter
          scrollFade
          style={{
            height: layerListHeight,
            maxHeight: LAYERS_PANEL_LIST_MAX_HEIGHT,
          }}
          viewportRef={scrollViewportRef}
        >
          <div className="flex flex-col px-1 pb-1" data-testid="layers-list">
            {startIndex > 0 ? (
              <div style={{ height: getLayerRowsHeight(startIndex) }} />
            ) : null}
            {layerListContent}
            {virtualBottomRowCount > 0 ? (
              <div
                style={{ height: getLayerRowsHeight(virtualBottomRowCount) }}
              />
            ) : null}
          </div>
        </ScrollArea>
      ) : null}
    </>
  );
};
