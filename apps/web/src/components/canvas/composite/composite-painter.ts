import {
  type CompositeNode,
  type CompositeUnit,
  type DropShadow,
  getRasterSampling,
} from "@punchpress/engine";
import { toRgb } from "@punchpress/punch-schema";
import type { CompositeLayer, CompositeLayers } from "./composite-layers";
import { applyMasks, paintMaskView } from "./composite-masks";
import { getScale, toDomMatrix } from "./composite-matrix";
import type { CompositeSources } from "./composite-sources";

type Context2d = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface CompositeScene {
  devicePixelRatio: number;
  layers: CompositeLayers;
  // A transient drag preview for `nodeId`, in document space.
  preview: (nodeId: string) => DOMMatrix | null;
  sources: CompositeSources;
  // Document space into the composite canvas's device pixels.
  view: DOMMatrix;
}

// Drag previews carried into a node: its own (with any ancestor's), and its
// parent's alone, which unlinked masks follow.
export interface CompositeCarry {
  node: DOMMatrix;
  parent: DOMMatrix;
}

// Paints one unit the way export does: each node's content, its layer and
// vector masks, then its shadows, then its opacity; clip stacks composite
// source-atop onto their base's masked content, so the group keeps the
// base's alpha, and the base's shadows and opacity apply to the group. A
// clipped layer in mask view shows its mask unclipped, over the group.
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

    for (const node of clipped) {
      paintNode(stack.context, node, scene, carry);
    }

    base.context.globalCompositeOperation = "source-atop";
    base.context.resetTransform();
    scene.layers.draw(base.context, stack);
    base.context.globalCompositeOperation = "source-over";
    scene.layers.release(stack);
  }

  composite(target, base, unit.base, scene, baseCarry.node);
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
  composite(target, layer, node, scene, carry.node);
  scene.layers.release(layer);
};

// Content with masks applied, before shadows and opacity.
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
    getRasterSampling({ height: footprint, width: footprint }) === "smooth";
  context.drawImage(
    raster.source,
    display.x,
    display.y,
    display.width,
    display.height
  );
  context.restore();
};

// A painted layer onto its parent: shadows under content, then opacity over
// both (export's filter-then-opacity order). Mask view paints as is.
const composite = (
  target: Context2d,
  layer: CompositeLayer,
  node: CompositeNode,
  scene: CompositeScene,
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

// Each shadow alone (the source drawn off canvas, its shadow shifted back
// on), in list order. Offsets and blur live in the owner's content space.
// Canvas shadowBlur is twice the Gaussian σ, as stored blur is.
const paintShadows = (
  target: Context2d,
  layer: CompositeLayer,
  effects: readonly DropShadow[],
  scene: CompositeScene,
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
