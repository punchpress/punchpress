import type { DropShadow, Editor } from "@punchpress/engine";
import {
  type CompositeLayers,
  getCompositeLayers,
} from "../composite/composite-layers";
import { compositeLayer } from "../composite/composite-painter";
import type { createOverviewRasters } from "./overview-rasters";
import { type OverviewContext, paintSvgElements } from "./paint-svg-elements";

type SceneNode = NonNullable<ReturnType<Editor["nodes"]["get"]>>;

interface PaintScene {
  drawRaster: ReturnType<typeof createOverviewRasters>["draw"];
  editor: Editor;
  layers: CompositeLayers;
}

export const paintNodeSubtreeToContext = (
  editor: Editor,
  context: CanvasRenderingContext2D,
  nodeId: string,
  drawRaster: PaintScene["drawRaster"]
) => {
  const layers = getCompositeLayers(editor);
  layers.resize(context.canvas.width, context.canvas.height);
  paintNode(context, nodeId, { drawRaster, editor, layers });
};

const paintNode = (
  target: OverviewContext,
  nodeId: string,
  scene: PaintScene
) => {
  const { editor, layers } = scene;
  const node = editor.nodes.get(nodeId);
  if (!node || node.visible === false || node.type === "empty") return;

  const opacity = typeof node.opacity === "number" ? node.opacity : 1;
  if (opacity <= 0) return;

  const effects = getShadows(node);
  const blendMode = "blendMode" in node ? node.blendMode : undefined;
  if (opacity >= 1 && !blendMode && effects.length === 0) {
    paintContent(target, node, scene);
    return;
  }

  const view = target.getTransform();
  const layer = layers.acquire();
  layer.context.setTransform(view);
  paintContent(layer.context, node, scene);
  compositeLayer(
    target,
    layer,
    {
      blendMode,
      effects,
      matrix: getContentMatrix(editor, node),
      opacity,
      showMask: false,
    },
    { layers, view },
    new DOMMatrix()
  );
  layers.release(layer);
};

const getShadows = (node: SceneNode) =>
  ("effects" in node ? (node.effects ?? []) : []).filter(
    (effect): effect is DropShadow =>
      effect.kind === "drop-shadow" && effect.enabled && effect.opacity > 0
  );

const getContentMatrix = (editor: Editor, node: SceneNode) =>
  editor.nodes.getLocalMatrix(
    node,
    node.type === "group"
      ? null
      : (editor.nodes.getRenderGeometry(node.id)?.bbox ??
          editor.nodes.getRenderFrame(node.id)?.bounds)
  );

const paintContent = (
  target: OverviewContext,
  node: SceneNode,
  scene: PaintScene
) => {
  const { drawRaster, editor, layers } = scene;
  if (node.type === "group") {
    for (const childId of editor.nodes.getChildIds(node.id)) {
      paintNode(target, childId, scene);
    }
    return;
  }

  const geometry = editor.nodes.getRenderGeometry(node.id);
  const m = getContentMatrix(editor, node);
  target.save();
  target.transform(m.a, m.b, m.c, m.d, m.e, m.f);

  const fallback = editor.nodes.fonts.getTextFallbackPreview(node, geometry);
  if (node.type === "image") {
    drawRaster(target, node);
  } else if (fallback) {
    target.fillStyle =
      editor.appearance.getNodePrimaryPaint(node)?.fill ?? "transparent";
    target.font = `${fallback.fontSize}px ${fallback.fontFamily || "sans-serif"}`;
    target.textAlign = "center";
    target.textBaseline = "middle";
    target.fillText(fallback.text, 0, fallback.baselineOffset, fallback.width);
  } else {
    paintSvgElements(
      target,
      editor.appearance.buildElements(
        editor.appearance.buildObjects(node, geometry),
        (key) => key
      ),
      layers
    );
  }
  target.restore();
};
