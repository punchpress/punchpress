import type { Bounds, RenderTree } from "@punchpress/engine";
import { useCallback, useMemo, useRef } from "react";
import { useCanvasSession } from "@/editor-react/use-canvas-session";
import { useViewportPresentationSync } from "@/editor-react/use-viewport-presentation-sync";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorValue } from "../../editor-react/use-editor-value";
import { CanvasRenderItems } from "./canvas-render-layer";
import {
  getCanvasSurfaceModeController,
  useCanvasSurfaceMode,
} from "./overview/canvas-surface-mode";
import {
  OVERVIEW_LOD_ZOOM_THRESHOLD,
  setOverviewLod,
} from "./overview/overview-lod";
import {
  getOverviewDomRoots,
  pinOverviewRoots,
} from "./overview/pin-overview-roots";
import { useCanvasNodePlacement } from "./placement/use-canvas-node-placement";
import { useCanvasCullBounds } from "./use-canvas-cull-bounds";

const CULL_NODE_THRESHOLD = 64;

const EMPTY_OVERVIEW_BOUNDS: Bounds = {
  height: 0,
  maxX: -1e12,
  maxY: -1e12,
  minX: -1e12,
  minY: -1e12,
  width: 0,
};

export const CanvasNodes = () => {
  const editor = useEditor();
  const layerRef = useRef<HTMLDivElement | null>(null);
  const fullTree = useEditorValue((activeEditor) =>
    activeEditor.nodes.getRenderTree()
  );
  const selectedNodeIds = useEditorValue((_, state) => state.selectedNodeIds);
  const hoveredNodeId = useEditorValue((_, state) => state.hoveredNodeId);
  const editingNodeId = useEditorValue((_, state) => state.editingNodeId);
  const pathEditingNodeId = useEditorValue(
    (_, state) => state.pathEditingNodeId
  );
  const focusedGroupId = useEditorValue((_, state) => state.focusedGroupId);

  const shouldCull = fullTree.placedNodeIds.length > CULL_NODE_THRESHOLD;
  const surfaceMode = useCanvasSurfaceMode();
  const cullBounds = useCanvasCullBounds(
    shouldCull || surfaceMode === "overview"
  );
  const overviewIndex = useEditorValue((editor) =>
    surfaceMode === "overview" ? editor.nodes.getSpatialIndex() : null
  );
  const domRoots = useMemo(
    () =>
      overviewIndex &&
      getOverviewDomRoots(overviewIndex, fullTree.items, cullBounds),
    [overviewIndex, fullTree, cullBounds]
  );
  const previousCulledRef = useRef<RenderTree | null>(null);

  useViewportPresentationSync(() => {
    const element = layerRef.current;
    if (!element) {
      return;
    }

    const isOverview =
      shouldCull && editor.viewport.zoom < OVERVIEW_LOD_ZOOM_THRESHOLD;
    setOverviewLod(element, isOverview);
  });

  const tree = useMemo(() => {
    const isOverviewSurface = surfaceMode === "overview";
    const activeBounds = isOverviewSurface ? EMPTY_OVERVIEW_BOUNDS : cullBounds;

    if (!((shouldCull || isOverviewSurface) && activeBounds)) {
      previousCulledRef.current = null;
      return fullTree;
    }

    const pinnedIds = new Set<string>(selectedNodeIds);
    if (hoveredNodeId) {
      pinnedIds.add(hoveredNodeId);
    }
    if (editingNodeId) {
      pinnedIds.add(editingNodeId);
    }
    if (pathEditingNodeId) {
      pinnedIds.add(pathEditingNodeId);
    }
    if (focusedGroupId) {
      pinnedIds.add(focusedGroupId);
    }
    const dragNodeIds = editor.selection.preview.drag?.nodeIds;
    if (dragNodeIds) {
      for (const nodeId of dragNodeIds) {
        pinnedIds.add(nodeId);
      }
    }

    if (domRoots) pinOverviewRoots(editor, pinnedIds, domRoots);

    const nextTree = editor.nodes.getCulledRenderTree(
      activeBounds,
      pinnedIds,
      previousCulledRef.current
    );
    previousCulledRef.current = nextTree;
    return nextTree;
  }, [
    cullBounds,
    domRoots,
    editingNodeId,
    editor,
    focusedGroupId,
    fullTree,
    hoveredNodeId,
    pathEditingNodeId,
    selectedNodeIds,
    shouldCull,
    surfaceMode,
  ]);

  const mountedArtboardIds = useMemo(() => {
    const ids = new Set<string>();
    for (const item of tree.items) {
      if (item.kind === "layer" && item.clip) {
        ids.add(item.nodeId);
      }
    }
    return ids;
  }, [tree]);

  useCanvasSession(
    useCallback(() => {
      getCanvasSurfaceModeController(editor).setDomMountedArtboardIds(
        mountedArtboardIds
      );
    }, [editor, mountedArtboardIds])
  );

  useCanvasNodePlacement(tree.placedNodeIds);

  return (
    <div className="canvas-node-layer absolute inset-0" ref={layerRef}>
      <CanvasRenderItems items={tree.items} />
    </div>
  );
};
