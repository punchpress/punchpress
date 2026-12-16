import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SortableList } from "@/components/ui/sortable-list";
import { PERF_COUNTERS, PERF_SPANS } from "@/performance/telemetry";
import { useWindowEvent } from "@/platform/use-window-event";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { LayerContourListRow } from "./layer-contour-list-row";
import { LayerControls } from "./layer-controls";
import { readDensity, virtualRange } from "./layer-layout";
import { LayerTreeDragGhost } from "./layer-tree-drag-ghost";
import { LayerTreeRow } from "./layer-tree-row";
import { LayersHeading } from "./layers-heading";
import { getLayerDrop } from "./layers-list-helpers";
import { useLayerTree } from "./use-layer-tree";

const LAYERS_PANEL_CHROME_HEIGHT = 84;
const LAYERS_PANEL_LIST_MAX_HEIGHT = `var(--layers-list-max-height, calc(100cqh - var(--pane-top) - var(--pane-bottom) - ${LAYERS_PANEL_CHROME_HEIGHT}px))`;

interface LayersListProps {
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

export const LayersList = ({ onOpenChange, open }: LayersListProps) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelLayers);
  const editor = useEditor();
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const [isLayerPointerInside, setIsLayerPointerInside] = useState(false);
  const [isLayerReorderActive, setIsLayerReorderActive] = useState(false);
  const [drop, setDrop] = useState<ReturnType<typeof getLayerDrop>>(null);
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
  const [search, setSearch] = useState<string | null>(null);
  const query = search?.trim().toLowerCase() ?? "";
  const {
    collapsedGroupIds,
    expandedDenseGroupIds,
    collapse,
    toggleCollapsedGroup,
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
  const isCanvasSelectionDragging = useEditorValue((_, state) => {
    return state.isSelectionDragging;
  }, PERF_SPANS.layersSelectorDragging);
  const isLayerSortingEnabled =
    !query &&
    !isCanvasSelectionDragging &&
    (isLayerPointerInside || isLayerReorderActive || inspectorId !== null);
  const { endIndex, startIndex } = virtualRange(
    offsets,
    layerScrollTop,
    layerViewportHeight
  );
  const renderedLayerRows = visibleLayerRows.slice(startIndex, endIndex);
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
  const layerRows = renderedLayerRows.map((row, index) => {
    if (row.kind === "contour") {
      return (
        <LayerContourListRow
          contourIndex={row.contourIndex}
          branches={row.branches}
          key={`${row.nodeId}:contour:${row.contourIndex}`}
          nodeId={row.nodeId}
        />
      );
    }

    return (
      <LayerTreeRow
        dropPosition={drop?.overId === row.nodeId ? drop.position : undefined}
        filtering={Boolean(query)}
        hasVisibleChildren={
          (visibleLayerRows[startIndex + index + 1]?.branches.length ?? 0) >
          row.branches.length
        }
        collapsedGroupIds={collapsedGroupIds}
        branches={row.branches}
        expandedDenseGroupIds={expandedDenseGroupIds}
        key={row.nodeId}
        nodeId={row.nodeId}
        inspectorOpen={inspectorId === row.nodeId}
        onInspect={setInspectorId}
        onToggleCollapse={toggleCollapsedGroup}
        sortable={isRenderedLayerSortingEnabled}
      />
    );
  });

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
    layerListContent = isRenderedLayerSortingEnabled ? (
      <SortableList
        items={renderedLayerNodeIds}
        onDropPreview={(move) =>
          setDrop(move ? getLayerDrop(editor, move) : null)
        }
        onMove={(move) => {
          const target = getLayerDrop(editor, move);
          if (!target) return;
          editor.nodes.moveToParent(
            target.activeId,
            target.parentId,
            target.beforeId
          );
          if (
            target.position === "inside" &&
            editor.nodes.get(target.activeId)?.parentId === target.parentId
          )
            reveal(target.activeId);
        }}
        onReorderEnd={() => {
          setDrop(null);
          setIsLayerReorderActive(false);
        }}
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
      <LayersHeading
        open={open}
        onOpenChange={onOpenChange}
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
          className="min-h-0 [&_[data-slot=scroll-area-scrollbar]]:me-0.5 [&_[data-slot=scroll-area-scrollbar]]:w-1"
          onPointerEnter={() => setIsLayerPointerInside(true)}
          onPointerLeave={() => {
            if (!scrollViewportRef.current?.querySelector("input:focus"))
              setIsLayerPointerInside(false);
          }}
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
            className="flex flex-col px-1 pb-1"
            data-testid="layers-list"
            style={style}
            data-density={density}
          >
            {startIndex > 0 ? (
              <div style={{ height: offsets[startIndex] }} />
            ) : null}
            {layerListContent}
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
