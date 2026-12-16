import {
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PERF_COUNTERS, PERF_SPANS } from "@/performance/telemetry";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { LayerContourListRow } from "./layer-contour-list-row";
import { LayerControls } from "./layer-controls";
import { LayerInsertion } from "./layer-insertion";
import { readDensity } from "./layer-layout";
import {
  LayerDragOverlayPortal,
  LayerListContextMenu,
  LayerThumbnailPreviewOverlay,
} from "./layer-list-overlays";
import { LayerTreeRow } from "./layer-tree-row";
import { LayersHeading } from "./layers-heading";
import { useLayerDrop } from "./use-layer-drop";
import { useLayerListOverlays } from "./use-layer-list-overlays";
import { useLayerNavigation } from "./use-layer-navigation";
import { useLayerScrollWindow } from "./use-layer-scroll-window";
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
  const listRef = useRef<HTMLDivElement | null>(null);
  const scrollTopRef = useRef(0);
  const [layerViewportHeight, setLayerViewportHeight] = useState(0);
  const [density, setDensity] = useState(readDensity);
  const [search, changeSearch] = useState<string | null>(null);
  const [filters, setFilters] = useState<string[]>([]);

  const setSearch = useCallback((value: string | null) => {
    if (value === null) setFilters([]);
    changeSearch(value);
  }, []);

  const query = useMemo(() => {
    const text = search?.trim().toLowerCase() ?? "";
    return text || filters.length ? { text, filters } : null;
  }, [search, filters]);

  const {
    collapse,
    expanded,
    height,
    offsets,
    onDisclosure,
    reveal,
    rowIndexById,
    style,
    visibleLayerRows,
  } = useLayerTree(
    scrollViewportRef,
    open,
    query,
    density,
    layerViewportHeight
  );

  const overlays = useLayerListOverlays({
    layerViewportHeight,
    offsets,
    open,
    rowIndexById,
    scrollTopRef,
  });
  const { clearPreview } = overlays;

  const { handleViewportScroll, viewportHeight, windowRange } =
    useLayerScrollWindow({
      offsets,
      onScroll: overlays.onViewportScroll,
      open,
      viewportRef: scrollViewportRef,
    });

  if (viewportHeight !== layerViewportHeight) {
    setLayerViewportHeight(viewportHeight);
  }

  const startIndex = Math.min(windowRange.startIndex, visibleLayerRows.length);
  const endIndex = Math.min(windowRange.endIndex, visibleLayerRows.length);
  const renderedLayerRows = useMemo(
    () => visibleLayerRows.slice(startIndex, endIndex),
    [visibleLayerRows, startIndex, endIndex]
  );

  const visibility = useLayerVisibility(visibleLayerRows);
  const isCanvasSelectionDragging = useEditorValue(
    (_, state) => state.isSelectionDragging,
    PERF_SPANS.layersSelectorDragging
  );
  const isLayerSortingEnabled =
    !query &&
    !isCanvasSelectionDragging &&
    renderedLayerRows.every((row) => row.kind === "node");

  const {
    active: isLayerReorderActive,
    activeDrag,
    activeId: activeDragId,
    drop,
    ghost,
    movingSelection,
    onListPointerDown,
    overlayRef,
  } = useLayerDrop({
    disabled: !isLayerSortingEnabled,
    expanded,
    listRef,
    offsets,
    onDisclosure,
    reveal,
    rows: visibleLayerRows,
    viewport: scrollViewportRef,
  });

  useLayoutEffect(() => {
    if (isLayerReorderActive) clearPreview();
  }, [isLayerReorderActive, clearPreview]);

  const navigation = useLayerNavigation(
    visibleLayerRows,
    renderedLayerRows,
    offsets,
    scrollViewportRef,
    onDisclosure
  );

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
        depth={row.depth}
        dropPosition={drop?.overId === row.nodeId ? drop.position : undefined}
        expanded={expanded}
        filtering={Boolean(query)}
        hasVisibleChildren={
          (visibleLayerRows[index + 1]?.depth ?? 0) > row.depth
        }
        inspectorOpen={!overlay && overlays.inspectorId === row.nodeId}
        isDragging={!overlay && activeDragId === row.nodeId}
        key={row.nodeId}
        navigation={navigation}
        nodeId={row.nodeId}
        onDisclosure={onDisclosure}
        onInspect={overlays.setInspectorId}
        onPreviewHover={overlays.onPreviewHover}
        onPreviewLeave={overlays.onPreviewLeave}
        onRenamingChange={overlays.setRenamingNodeId}
        overlay={overlay}
        renaming={!overlay && overlays.renamingNodeId === row.nodeId}
      />
    );
  };

  const layerListContent: ReactNode =
    visibleLayerRows.length > 0 ? (
      renderedLayerRows.map((_, index) => renderRow(startIndex + index))
    ) : (
      <div className="text-muted-foreground flex h-(--layer-row-height) items-center px-(--menu-item-px) text-(length:--chrome-text-sm)">
        {query ? "No matching layers" : "No layers yet."}
      </div>
    );

  const virtualBottomRowCount = Math.max(0, visibleLayerRows.length - endIndex);
  const dragRowIndex = activeDrag
    ? (rowIndexById.get(activeDrag.activeId) ?? -1)
    : -1;
  const dropOverIndex = drop ? (rowIndexById.get(drop.overId) ?? -1) : -1;

  return (
    <>
      <LayersHeading
        collapse={() => {
          setSearch(null);
          collapse();
        }}
        density={density}
        expand={() => {
          setSearch(null);
          onDisclosure("all", true);
        }}
        filters={filters}
        onOpenChange={onOpenChange}
        open={open}
        reveal={() => {
          setSearch(null);
          reveal();
        }}
        search={search}
        setDensity={setDensity}
        setFilters={setFilters}
        setSearch={setSearch}
      />
      {open && <LayerControls />}
      {open ? (
        <ScrollArea
          className="min-h-0 has-[[data-reordering]]:cursor-grabbing [&_[data-slot=scroll-area-scrollbar]]:me-0.5 [&_[data-slot=scroll-area-scrollbar]]:w-1"
          onViewportScroll={handleViewportScroll}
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
          <LayerListContextMenu
            nodeId={overlays.contextMenuNodeId}
            onContextMenuCapture={overlays.handleContextMenuCapture}
            onOpenChange={overlays.handleContextMenuOpenChange}
            onStartRenaming={overlays.handleStartContextRename}
          >
            <div
              aria-label="Layer rows"
              className="relative flex flex-col px-1 pb-1 [overflow-anchor:none] data-reordering:pointer-events-none"
              data-density={density}
              data-moving-selection={movingSelection ? "" : undefined}
              data-reordering={isLayerReorderActive ? "" : undefined}
              data-testid="layers-list"
              {...visibility}
              onPointerDown={onListPointerDown}
              ref={listRef}
              role="group"
              style={style}
            >
              {startIndex > 0 ? (
                <div style={{ height: offsets[startIndex] }} />
              ) : null}
              {layerListContent}
              {drop && (
                <LayerInsertion
                  offsets={offsets}
                  overIndex={dropOverIndex}
                  position={drop.position}
                  rows={visibleLayerRows}
                />
              )}
              {virtualBottomRowCount > 0 ? (
                <div
                  style={{
                    height:
                      offsets[visibleLayerRows.length] - offsets[endIndex],
                  }}
                />
              ) : null}
            </div>
          </LayerListContextMenu>
          <LayerThumbnailPreviewOverlay preview={overlays.preview} />
          <LayerDragOverlayPortal
            activeDrag={activeDrag}
            ghostRef={ghost}
            overlayRef={overlayRef}
            style={style}
          >
            {dragRowIndex >= 0 ? renderRow(dragRowIndex, true) : null}
          </LayerDragOverlayPortal>
        </ScrollArea>
      ) : null}
    </>
  );
};
