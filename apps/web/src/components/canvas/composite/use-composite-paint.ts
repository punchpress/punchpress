import {
  type CompositeNode,
  type CompositePlan,
  type CompositeUnit,
  getCompositePlan,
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
    let previous: CompositeFrame | null = null;
    // Document rects to repaint; null repaints everything.
    let dirty: Rect[] | null = null;
    let frame = 0;

    const paint = () => {
      frame = 0;
      previous = paintComposite({
        canvas,
        dirty,
        editor,
        layers,
        plan,
        previous,
      });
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
    const releases = [
      editor.subscribeViewportPresentation(repaint),
      editor.subscribeSelectionDragPreview(repaint),
      editor.subscribeMaskPixels((changedId: string, rect?: Rect) => {
        const node = nodes.get(changedId);
        const plane = node ? editor.getMaskPixels(changedId) : null;

        if (node) {
          request(rect && plane ? getMaskDirtyRect(node, plane, rect) : null);
        }
      }),
      sources.subscribe(repaint),
      sources.retain(plan),
      runtime?.subscribe?.(repaint),
      ...[...nodes.keys()].map((id) =>
        runtime?.subscribePresentation?.(id, repaint)
      ),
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
