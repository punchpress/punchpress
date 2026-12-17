import type { Bounds, RenderItem, RenderTree } from "@punchpress/engine";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorValue } from "../../editor-react/use-editor-value";
import { CanvasRenderItems } from "./canvas-render-layer";
import {
  getCanvasSurfaceModeController,
  SURFACE_ARTBOARD_THRESHOLD,
  SURFACE_NODE_THRESHOLD,
  useCanvasSurfaceMode,
} from "./overview/canvas-surface-mode";
import { useCanvasNodePlacement } from "./placement/use-canvas-node-placement";
import { useCanvasCullBounds } from "./use-canvas-cull-bounds";

const CULL_NODE_THRESHOLD = 64;
export const OVERVIEW_LOD_ZOOM_THRESHOLD = 0.2;

const EMPTY_OVERVIEW_BOUNDS: Bounds = {
  height: 0,
  maxX: -1e12,
  maxY: -1e12,
  minX: -1e12,
  minY: -1e12,
  width: 0,
};

const containsComposite = (items: readonly RenderItem[]): boolean => {
  for (const item of items) {
    if (item.kind === "composite") {
      return true;
    }
    if (item.kind === "layer" && containsComposite(item.children)) {
      return true;
    }
  }
  return false;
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

  const artboardLayerCount = useMemo(() => {
    let count = 0;
    for (const item of fullTree.items) {
      if (item.kind === "layer" && item.clip) {
        count += 1;
      }
    }
    return count;
  }, [fullTree]);

  const shouldCull = fullTree.placedNodeIds.length > CULL_NODE_THRESHOLD;
  const overviewCapable =
    artboardLayerCount > SURFACE_ARTBOARD_THRESHOLD ||
    (artboardLayerCount > 0 &&
      fullTree.placedNodeIds.length > SURFACE_NODE_THRESHOLD);
  const surfaceMode = useCanvasSurfaceMode(overviewCapable);
  const cullBounds = useCanvasCullBounds(shouldCull);
  const previousCulledRef = useRef<RenderTree | null>(null);

  useLayoutEffect(() => {
    const element = layerRef.current;
    if (!element) {
      return;
    }

    if (!shouldCull) {
      delete element.dataset.canvasLod;
      return;
    }

    let lastOverview = false;

    const syncLod = () => {
      const isOverview = editor.viewport.zoom < OVERVIEW_LOD_ZOOM_THRESHOLD;
      if (isOverview === lastOverview) {
        return;
      }

      lastOverview = isOverview;
      if (isOverview) {
        element.dataset.canvasLod = "overview";
      } else {
        delete element.dataset.canvasLod;
      }
    };

    syncLod();
    return editor.viewport.subscribePresentation(syncLod);
  }, [editor, shouldCull]);

  const tree = useMemo(() => {
    const isOverviewSurface = overviewCapable && surfaceMode === "overview";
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

    if (isOverviewSurface) {
      for (const item of fullTree.items) {
        if (
          item.kind === "layer" &&
          item.clip &&
          containsComposite(item.children)
        ) {
          pinnedIds.add(item.nodeId);
        }
      }
    }

    const nextTree = editor.nodes.getCulledRenderTree(
      activeBounds,
      pinnedIds,
      previousCulledRef.current
    );
    previousCulledRef.current = nextTree;
    return nextTree;
  }, [
    cullBounds,
    editingNodeId,
    editor,
    focusedGroupId,
    fullTree,
    hoveredNodeId,
    overviewCapable,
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

  getCanvasSurfaceModeController(editor).setDomMountedArtboardIds(
    mountedArtboardIds
  );

  useCanvasNodePlacement(tree.placedNodeIds);

  return (
    <div className="canvas-node-layer absolute inset-0" ref={layerRef}>
      <CanvasRenderItems items={tree.items} />
    </div>
  );
};
