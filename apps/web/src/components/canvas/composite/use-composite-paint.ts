import {
  type CompositeNode,
  type CompositePlan,
  type CompositeUnit,
  getCompositePlan,
  incrementPerfCounter,
  measurePerf,
  PERF_COUNTERS,
  PERF_SPANS,
} from "@punchpress/engine";
import { type RefObject, useLayoutEffect } from "react";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import {
  type CompositeFrame,
  getMaskDirtyRect,
  getUnitNodes,
  paintComposite,
} from "./composite-frame";
import { getCompositeLayers } from "./composite-layers";
import { getCompositeSources } from "./composite-sources";

type Rect = CompositeFrame["rect"];

// Keeps one composite canvas painted from the engine's composite plan.
// Repaints wait for the next frame; until then the canvas keeps its stage
// placement, so pan and zoom never make content jump. A mask stroke repaints
// only the rects its dabs touched; anything else repaints the whole canvas.
export const useCompositePaint = (
  nodeId: string,
  canvasRef: RefObject<HTMLCanvasElement | null>
) => {
  const editor = useEditor();
  const plan = useEditorValue((editor) =>
    getCompositePlan(editor, nodeId)
  ) as CompositePlan | null;

  useLayoutEffect(() => {
    const canvas = canvasRef.current;

    if (!(canvas && plan)) {
      return;
    }

    const layers = getCompositeLayers(editor);
    const sources = getCompositeSources(editor);
    const nodes = collectNodes(plan.unit);
    const nodeIds = [...nodes.keys()];
    let previous: CompositeFrame | null = null;
    // Document rects to repaint; null repaints everything.
    let dirty: Rect[] | null = null;
    let frame = 0;

    const paint = () => {
      frame = 0;
      incrementPerfCounter(PERF_COUNTERS.renderCompositePaint);
      previous = measurePerf(PERF_SPANS.maskCompositePaint, () =>
        paintComposite({
          canvas,
          dirty,
          editor,
          layers,
          plan,
          previous,
        })
      );
      dirty = [];
    };
    const request = (rect: Rect | null) => {
      if (!rect) {
        dirty = null;
      } else if (dirty) {
        dirty.push(rect);
      }

      if (!frame) {
        frame = requestAnimationFrame(paint);
      }
    };
    const repaint = () => request(null);
    const runtime = editor.rasterSurface;
    let hadRelevantDragPreview = hasRelevantDragPreview(
      editor.selectionDragPreview,
      nodes
    );
    const presentationById = new Map(
      nodeIds.map((id) => [id, runtime?.getPresentation?.(id) ?? null])
    );

    const releases = [
      editor.subscribeViewportPresentation(repaint),
      editor.subscribeSelectionDragPreview(() => {
        const relevant = hasRelevantDragPreview(
          editor.selectionDragPreview,
          nodes
        );

        if (relevant || hadRelevantDragPreview) {
          hadRelevantDragPreview = relevant;
          repaint();
        }
      }),
      editor.subscribeMaskPixels((changedId: string, rect?: Rect) => {
        const node = nodes.get(changedId);
        const plane = node ? editor.getMaskPixels(changedId) : null;

        if (node) {
          request(rect && plane ? getMaskDirtyRect(node, plane, rect) : null);
        }
      }),
      sources.subscribe(repaint),
      sources.retain(plan),
      runtime?.subscribe?.(() => {
        let changed = false;

        for (const id of nodeIds) {
          const next = runtime.getPresentation?.(id) ?? null;

          if (next !== presentationById.get(id)) {
            presentationById.set(id, next);
            changed = true;
          }
        }

        if (changed) {
          repaint();
        }
      }),
      ...nodeIds.map((id) => runtime?.subscribePresentation?.(id, repaint)),
    ];

    paint();
    window.addEventListener("resize", repaint);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", repaint);

      for (const release of releases) {
        release?.();
      }
    };
  }, [canvasRef, editor, plan]);
};

const hasRelevantDragPreview = (
  preview: {
    effectiveNodeIdSet?: ReadonlySet<string>;
    nodeIds?: readonly string[];
    resize?: unknown;
  } | null,
  nodes: ReadonlyMap<string, CompositeNode>
) => {
  if (!preview) {
    return false;
  }

  if (preview.nodeIds?.some((id) => nodes.has(id))) {
    return true;
  }

  if (preview.resize && preview.effectiveNodeIdSet) {
    for (const id of preview.effectiveNodeIdSet) {
      if (nodes.has(id)) {
        return true;
      }
    }
  }

  return false;
};

const collectNodes = (
  unit: CompositeUnit,
  nodes = new Map<string, CompositeNode>()
) => {
  for (const node of getUnitNodes(unit)) {
    nodes.set(node.id, node);

    if (node.content.kind === "group") {
      for (const child of node.content.units) {
        collectNodes(child, nodes);
      }
    }
  }

  return nodes;
};
