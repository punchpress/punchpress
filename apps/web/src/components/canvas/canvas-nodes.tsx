import type { RenderTree } from "@punchpress/engine";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorValue } from "../../editor-react/use-editor-value";
import { CanvasRenderItems } from "./canvas-render-layer";
import { useCanvasNodePlacement } from "./placement/use-canvas-node-placement";
import { useCanvasCullBounds } from "./use-canvas-cull-bounds";

const CULL_NODE_THRESHOLD = 64;
export const OVERVIEW_LOD_ZOOM_THRESHOLD = 0.2;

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
    if (!(shouldCull && cullBounds)) {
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

    const nextTree = editor.nodes.getCulledRenderTree(
      cullBounds,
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
    pathEditingNodeId,
    selectedNodeIds,
    shouldCull,
  ]);

  useCanvasNodePlacement(tree.placedNodeIds);

  return (
    <div className="canvas-node-layer absolute inset-0" ref={layerRef}>
      <CanvasRenderItems items={tree.items} />
    </div>
  );
};
