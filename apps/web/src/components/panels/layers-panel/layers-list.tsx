import {
  type ReactNode,
  useMemo,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SortableList } from "@/components/ui/sortable-list";
import { PERF_COUNTERS, PERF_SPANS } from "@/performance/telemetry";
import { useWindowEvent } from "@/platform/use-window-event";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { LayerContourListRow } from "./layer-contour-list-row";
import { LayerControls } from "./layer-controls";
import { LayerInsertion } from "./layer-insertion";
import { readDensity, virtualRange } from "./layer-layout";
import { LayerTreeDragGhost } from "./layer-tree-drag-ghost";
import { LayerTreeRow } from "./layer-tree-row";
import { LayersHeading } from "./layers-heading";
import { useLayerDrop } from "./use-layer-drop";
import { useLayerNavigation } from "./use-layer-navigation";
import { useLayerTree } from "./use-layer-tree";
import { useLayerVisibility } from "./use-layer-visibility";

const LAYERS_PANEL_CHROME_HEIGHT = 84;
const LAYERS_PANEL_LIST_MAX_HEIGHT = `var(--layers-list-max-height, calc(100cqh - var(--pane-top) - var(--pane-bottom) - ${LAYERS_PANEL_CHROME_HEIGHT}px))`;

interface LayersListProps {
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

export const LayersList = ({ onOpenChange, open }: LayersListProps) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelLayers);
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);

  const [inspectorId, setInspectorId] = useState<string | null>(null);
  useWindowEvent(
    "pointerdown",
    (event) => {
      if (
        inspectorId &&
        event.target instanceof Element &&
        event.target.closest(".canvas-surface, .canvas-moveable")
      ) {
        setInspectorId(null);
      }
    },
    true
  );
  const [layerScrollTop, setLayerScrollTop] = useState(0);
  const [layerViewportHeight, setLayerViewportHeight] = useState(0);
  const [density, setDensity] = useState(readDensity);
  const [search, changeSearch] = useState<string | null>(null);
  const [filters, setFilters] = useState<string[]>([]);
  const setSearch = (value: string | null) => {
    if (value === null) setFilters([]);
    changeSearch(value);
  };
  const query = useMemo(() => {
    const text = search?.trim().toLowerCase() ?? "";
    return text || filters.length ? { text, filters } : null;
  }, [search, filters]);
  const {
    expanded,
    collapse,
    onDisclosure,
    visibleLayerRows,
    offsets,
    height,
    style,
    reveal,
  } = useLayerTree(
    scrollViewportRef,
    open,
    query,
    density,
    layerViewportHeight
  );
  const visibility = useLayerVisibility(visibleLayerRows);
  const {
    active: isLayerReorderActive,
    movingSelection,
    ghost,
    drop,
    handlers,
  } = useLayerDrop(scrollViewportRef, expanded, onDisclosure, reveal);
  const isCanvasSelectionDragging = useEditorValue((_, state) => {
    return state.isSelectionDragging;
  }, PERF_SPANS.layersSelectorDragging);
  const isLayerSortingEnabled = !query && !isCanvasSelectionDragging;
  const { endIndex, startIndex } = virtualRange(
    offsets,
    layerScrollTop,
    layerViewportHeight
  );
  const renderedLayerRows = visibleLayerRows.slice(startIndex, endIndex);
  const navigation = useLayerNavigation(
    visibleLayerRows,
    renderedLayerRows,
    offsets,
    scrollViewportRef,
    onDisclosure
  );
  const isRenderedLayerSortingEnabled =
    isLayerSortingEnabled &&
    renderedLayerRows.every((row) => row.kind === "node");
  const renderedLayerNodeIds = renderedLayerRows
    .filter((row) => row.kind === "node")
    .map((row) => row.nodeId);
  const virtualBottomRowCount = Math.max(0, visibleLayerRows.length - endIndex);
  if (inspectorId !== null) {
    const index = renderedLayerRows.findIndex(
      (row) => row.kind === "node" && row.nodeId === inspectorId
    );
    const center =
      (offsets[startIndex + index] + offsets[startIndex + index + 1]) / 2 -
      layerScrollTop;
    if (!open || index < 0 || center < 0 || center > layerViewportHeight)
      setInspectorId(null);
  }
  const renderRow = (index: number, overlay = false) => {
    const row = visibleLayerRows[index];
    if (!row) return null;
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
        dropPosition={drop?.overId === row.nodeId ? drop.position : undefined}
        navigation={navigation}
        filtering={Boolean(query)}
        hasVisibleChildren={
          (visibleLayerRows[index + 1]?.depth ?? 0) > row.depth
        }
        expanded={expanded}
        depth={row.depth}

        key={row.nodeId}
        nodeId={row.nodeId}
        inspectorOpen={!overlay && inspectorId === row.nodeId}
        onInspect={setInspectorId}
        onDisclosure={onDisclosure}
        overlay={overlay}
        sortable={isRenderedLayerSortingEnabled}
      />
    );
  };
  const layerRows = renderedLayerRows.map((_, index) =>
    renderRow(startIndex + index)
  );

  useLayoutEffect(() => {
    const viewportElement = scrollViewportRef.current;

    if (!open || !viewportElement) {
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
  }, [open]);
  let layerListContent: ReactNode = (
    <div className="text-muted-foreground flex h-(--layer-row-height) items-center px-(--menu-item-px) text-(length:--chrome-text-sm)">
      {query ? "No matching layers" : "No layers yet."}
    </div>
  );

  if (visibleLayerRows.length > 0) {
    layerListContent = (
      <SortableList
        disabled={!isRenderedLayerSortingEnabled}
        items={renderedLayerNodeIds}
        {...handlers}
        renderDragOverlay={(nodeId) => (
          <LayerTreeDragGhost ref={ghost} style={style} nodeId={nodeId}>
            {renderRow(
              visibleLayerRows.findIndex((row) => row.nodeId === nodeId),
              true
            )}
          </LayerTreeDragGhost>
        )}
      >
        {layerRows}
      </SortableList>
    );
  }

  return (
    <>
      <LayersHeading
        open={open}
        onOpenChange={onOpenChange}
        filters={filters}
        setFilters={setFilters}
        expand={() => {
          setSearch(null);
          onDisclosure("all", true);
        }}
        search={search}
        setSearch={setSearch}
        density={density}
        setDensity={setDensity}
        collapse={() => {
          setSearch(null);
          collapse();
        }}
        reveal={() => {
          setSearch(null);
          reveal();
        }}
      />
      {open && <LayerControls />}
      {open ? (
        <ScrollArea
          className="min-h-0 has-[[data-reordering]]:cursor-grabbing [&_[data-slot=scroll-area-scrollbar]]:me-0.5 [&_[data-slot=scroll-area-scrollbar]]:w-1"
          onViewportScroll={(event) => {
            setLayerScrollTop(event.currentTarget.scrollTop);
          }}
          scrollFade
          style={{
            height,
            maxHeight:
              search === null
                ? LAYERS_PANEL_LIST_MAX_HEIGHT
                : `calc(${LAYERS_PANEL_LIST_MAX_HEIGHT} - 30px)`,
          }}
          viewportRef={scrollViewportRef}
        >
          <div
            className="relative flex flex-col px-1 pb-1 [overflow-anchor:none] data-reordering:pointer-events-none"
            data-moving-selection={movingSelection ? "" : undefined}
            data-reordering={isLayerReorderActive ? "" : undefined}
            data-testid="layers-list"
            role="group"
            aria-label="Layer rows"
            {...visibility}
            style={style}
            data-density={density}
          >
            {startIndex > 0 ? (
              <div style={{ height: offsets[startIndex] }} />
            ) : null}
            {layerListContent}
            {drop && (
              <LayerInsertion
                rows={visibleLayerRows}
                offsets={offsets}
                overId={drop.overId}
                position={drop.position}
              />
            )}
            {virtualBottomRowCount > 0 ? (
              <div
                style={{
                  height: offsets[visibleLayerRows.length] - offsets[endIndex],
                }}
              />
            ) : null}
          </div>
        </ScrollArea>
      ) : null}
    </>
  );
};
