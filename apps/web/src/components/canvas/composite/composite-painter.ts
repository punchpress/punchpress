import type {
  CompositeNode,
  CompositeUnit,
  DropShadow,
  RasterSampling,
} from "@punchpress/engine";
import { toRgb } from "@punchpress/punch-schema";
import type { CompositeLayer, CompositeLayers } from "./composite-layers";
import { applyMasks, paintMaskView } from "./composite-masks";
import { getScale, toDomMatrix } from "./composite-matrix";
import type { CompositeSources } from "./composite-sources";

type Context2d = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface CompositeScene {
  devicePixelRatio: number;
  getRasterSampling: (footprint: {
    height: number;
    width: number;
  }) => RasterSampling;
  layers: CompositeLayers;
  preview: (nodeId: string) => DOMMatrix | null;
  sources: CompositeSources;
  view: DOMMatrix;
}

export interface CompositeCarry {
  node: DOMMatrix;
  parent: DOMMatrix;
}

export const paintUnit = (
  target: Context2d,
  unit: CompositeUnit,
  scene: CompositeScene,
  carry: DOMMatrix
) => {
  if (unit.kind === "node") {
    paintNode(target, unit.node, scene, carry);
    return;
  }

  const baseCarry = withPreview(unit.base.id, scene, carry);
  const base = scene.layers.acquire();

  paintBody(base, unit.base, scene, baseCarry);

  const clipped = unit.clipped.filter((node) => !node.showMask);

  if (!unit.base.showMask && clipped.length > 0) {
    const stack = scene.layers.acquire();

    if (clipped.some((node) => node.blendMode && node.blendMode !== "normal")) {
      const backdrop = base.context.getImageData(
        0,
        0,
        scene.layers.width,
        scene.layers.height
      );
      for (let i = 3; i < backdrop.data.length; i += 4) backdrop.data[i] = 255;
      stack.context.putImageData(backdrop, 0, 0);
    }
    for (const node of clipped) {
      paintNode(stack.context, node, scene, carry);
    }

    base.context.globalCompositeOperation = "source-atop";
    base.context.resetTransform();
    scene.layers.draw(base.context, stack);
    base.context.globalCompositeOperation = "source-over";
    scene.layers.release(stack);
  }

  compositeLayer(target, base, unit.base, scene, baseCarry.node);
  scene.layers.release(base);

  for (const node of unit.clipped) {
    if (node.showMask) {
      paintNode(target, node, scene, carry);
    }
  }
};

const paintNode = (
  target: Context2d,
  node: CompositeNode,
  scene: CompositeScene,
  parentCarry: DOMMatrix
) => {
  const carry = withPreview(node.id, scene, parentCarry);
  const layer = scene.layers.acquire();

  paintBody(layer, node, scene, carry);
  compositeLayer(target, layer, node, scene, carry.node);
  scene.layers.release(layer);
};

const paintBody = (
  layer: CompositeLayer,
  node: CompositeNode,
  scene: CompositeScene,
  carry: CompositeCarry
) => {
  if (node.showMask) {
    paintMaskView(layer, node, scene, carry);
    return;
  }

  paintContent(layer.context, node, scene, carry.node);
  applyMasks(layer, node, scene, carry);
};

const paintContent = (
  context: Context2d,
  node: CompositeNode,
  scene: CompositeScene,
  carry: DOMMatrix
) => {
  const { content } = node;
  const matrix = scene.view.multiply(carry).multiply(toDomMatrix(node.matrix));

  if (content.kind === "group") {
    for (const unit of content.units) {
      paintUnit(context, unit, scene, carry);
    }
    return;
  }

  if (content.kind === "svg") {
    const image = scene.sources.getSvg(content.markup);

    if (image) {
      context.setTransform(matrix);
      context.drawImage(
        image,
        content.bounds.minX,
        content.bounds.minY,
        content.bounds.width,
        content.bounds.height
      );
    }
    return;
  }

  if (content.kind !== "image") {
    return;
  }

  const raster = scene.sources.getRaster(node.id, content);

  if (!raster) {
    return;
  }

  const { display } = raster;
  const footprint =
    (getScale(matrix) / scene.devicePixelRatio) *
    (display.width / Math.max(1, raster.sampleWidth));

  context.save();
  context.setTransform(matrix);
  context.beginPath();
  context.rect(0, 0, content.width, content.height);
  context.clip();
  context.imageSmoothingEnabled =
    scene.getRasterSampling({ height: footprint, width: footprint }) ===
    "smooth";
  context.drawImage(
    raster.source,
    display.x,
    display.y,
    display.width,
    display.height
  );
  context.restore();
};

type LayerNode = Pick<
  CompositeNode,
  "blendMode" | "effects" | "matrix" | "opacity" | "showMask"
>;
type LayerScene = Pick<CompositeScene, "layers" | "view">;

export const compositeLayer = (
  target: Context2d,
  layer: CompositeLayer,
  node: LayerNode,
  scene: LayerScene,
  carry: DOMMatrix
) => {
  target.save();
  if (node.blendMode && node.blendMode !== "normal" && !node.showMask)
    target.globalCompositeOperation = node.blendMode;
  drawLayer(target, layer, node, scene, carry);
  target.restore();
};

const drawLayer = (
  target: Context2d,
  layer: CompositeLayer,
  node: LayerNode,
  scene: LayerScene,
  carry: DOMMatrix
) => {
  target.resetTransform();

  if (node.showMask || node.effects.length === 0) {
    target.globalAlpha = node.showMask ? 1 : node.opacity;
    scene.layers.draw(target, layer);
    target.globalAlpha = 1;
    return;
  }

  const shadowSpace = scene.view
    .multiply(carry)
    .multiply(toDomMatrix(node.matrix));

  if (node.opacity >= 1) {
    paintShadows(target, layer, node.effects, scene, shadowSpace);
    scene.layers.draw(target, layer);
    return;
  }

  const merged = scene.layers.acquire();

  paintShadows(merged.context, layer, node.effects, scene, shadowSpace);
  scene.layers.draw(merged.context, layer);
  target.globalAlpha = node.opacity;
  scene.layers.draw(target, merged);
  target.globalAlpha = 1;
  scene.layers.release(merged);
};

const paintShadows = (
  target: Context2d,
  layer: CompositeLayer,
  effects: readonly DropShadow[],
  scene: LayerScene,
  space: DOMMatrix
) => {
  const away = scene.layers.width + scene.layers.height;
  const scale = getScale(space);

  for (const effect of effects) {
    const { b, g, r } = toRgb(effect.color);

    target.save();
    target.resetTransform();
    target.shadowColor = `rgba(${r}, ${g}, ${b}, ${effect.opacity})`;
    target.shadowBlur = effect.blur * scale;
    target.shadowOffsetX = space.a * effect.x + space.c * effect.y + away;
    target.shadowOffsetY = space.b * effect.x + space.d * effect.y;
    scene.layers.draw(target, layer, -away);
    target.restore();
  }
};

const withPreview = (
  nodeId: string,
  scene: CompositeScene,
  parent: DOMMatrix
): CompositeCarry => {
  const preview = scene.preview(nodeId);
  return { node: preview ? preview.multiply(parent) : parent, parent };
};
