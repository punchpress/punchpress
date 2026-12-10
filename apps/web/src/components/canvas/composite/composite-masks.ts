import type { CompositeNode } from "@punchpress/engine";
import type { CompositeLayer } from "./composite-layers";
import { getScale, toDomMatrix } from "./composite-matrix";
import type { CompositeCarry, CompositeScene } from "./composite-painter";

// alpha = content · layer mask' · vector mask', each mask shaped as
// m' = (1 - d) + d · blur(m, feather / 2), all in device pixels.
export const applyMasks = (
  layer: CompositeLayer,
  node: CompositeNode,
  scene: CompositeScene,
  carry: CompositeCarry
) => {
  const plan = node.mask;

  if (!plan) {
    return;
  }

  const { context } = layer;

  context.resetTransform();
  context.globalCompositeOperation = "destination-in";

  if (plan.layer?.kind === "uniform") {
    context.fillStyle = `rgba(0, 0, 0, ${plan.layer.alpha})`;
    scene.layers.fill(layer);
  } else if (plan.layer && node.maskMatrix) {
    const space = getMaskSpace(scene, carry, node.maskMatrix, node.maskLinked);
    const mask = shape(
      paintPixelMask(node, plan.layer.outside, scene, space),
      plan.layer,
      scene,
      space
    );

    scene.layers.draw(context, mask);
    scene.layers.release(mask);
  }

  // An empty path (no contours) hides everything, as in export.
  if (plan.vector && node.vectorMaskMatrix && node.vectorMaskPath !== null) {
    const space = getMaskSpace(
      scene,
      carry,
      node.vectorMaskMatrix,
      node.vectorMaskLinked
    );
    const mask = scene.layers.acquire();
    const path = new Path2D(node.vectorMaskPath);

    if (plan.vector.invert) {
      scene.layers.fill(mask);
      mask.context.globalCompositeOperation = "destination-out";
    }

    mask.context.setTransform(space);
    mask.context.fill(path, plan.vector.fillRule);

    const shaped = shape(mask, plan.vector, scene, space);

    scene.layers.draw(context, shaped);
    scene.layers.release(shaped);
  }

  context.globalCompositeOperation = "source-over";
};

// Mask view: the layer mask as opaque grayscale over the layer's extent and
// the mask's bounds, unshaped and even while disabled, as Photoshop's
// Alt-click shows it.
export const paintMaskView = (
  layer: CompositeLayer,
  node: CompositeNode,
  scene: CompositeScene,
  carry: CompositeCarry
) => {
  const { context } = layer;
  const content = scene.view
    .multiply(carry.node)
    .multiply(toDomMatrix(node.matrix));
  const space = node.maskMatrix
    ? getMaskSpace(scene, carry, node.maskMatrix, node.maskLinked)
    : content;
  const extent = getContentExtent(node);
  const bounds = scene.sources.getMask(node.id)?.bounds;

  context.fillStyle = "#000000";

  if (extent) {
    context.setTransform(content);
    context.fillRect(extent.x, extent.y, extent.width, extent.height);
  } else {
    scene.layers.fill(layer);
  }

  if (bounds) {
    context.setTransform(space);
    context.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);
  }

  const white = scene.layers.acquire();
  const mask = paintPixelMask(node, node.maskOutside ?? 255, scene, space);

  white.context.fillStyle = "#ffffff";
  scene.layers.fill(white);
  white.context.globalCompositeOperation = "destination-in";
  scene.layers.draw(white.context, mask);
  scene.layers.release(mask);

  context.resetTransform();
  context.globalCompositeOperation = "source-atop";
  scene.layers.draw(context, white);
  context.globalCompositeOperation = "source-over";
  scene.layers.release(white);
};

// The raw mask: the plane over its bounds, `outside` everywhere else. With
// outside = 255 the plane adds onto a hole cut for it, so a bounds edge pixel
// covered c gets (1 - c) + c · value and no seam shows at fractional scale.
const paintPixelMask = (
  node: CompositeNode,
  outside: number,
  scene: CompositeScene,
  space: DOMMatrix
) => {
  const mask = scene.layers.acquire();
  const { context } = mask;
  const source = scene.sources.getMask(node.id);

  if (outside === 255) {
    scene.layers.fill(mask);
  }

  if (source) {
    const { bounds } = source;

    context.setTransform(space);

    if (outside === 255) {
      context.globalCompositeOperation = "destination-out";
      context.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);
    }

    context.globalCompositeOperation =
      outside === 255 ? "lighter" : "source-over";
    context.drawImage(
      source.canvas,
      bounds.x,
      bounds.y,
      bounds.width,
      bounds.height
    );
  }

  return mask;
};

// Feather (a blur at the mask's screen scale), then density.
const shape = (
  mask: CompositeLayer,
  { density, feather }: { density: number; feather: number },
  scene: CompositeScene,
  space: DOMMatrix
) => {
  let current = mask;

  if (feather > 0) {
    const blurred = scene.layers.acquire();

    blurred.context.filter = `blur(${(feather / 2) * getScale(space)}px)`;
    scene.layers.draw(blurred.context, current);
    scene.layers.release(current);
    current = blurred;
  }

  if (density < 1) {
    const dense = scene.layers.acquire();

    dense.context.fillStyle = `rgba(0, 0, 0, ${1 - density})`;
    scene.layers.fill(dense);
    dense.context.globalCompositeOperation = "lighter";
    dense.context.globalAlpha = density;
    scene.layers.draw(dense.context, current);
    scene.layers.release(current);
    current = dense;
  }

  return current;
};

// A linked mask follows its layer's drag preview; an unlinked one stays put
// unless an ancestor moves.
const getMaskSpace = (
  scene: CompositeScene,
  carry: CompositeCarry,
  matrix: CompositeNode["matrix"],
  linked: boolean
) =>
  scene.view
    .multiply(linked ? carry.node : carry.parent)
    .multiply(toDomMatrix(matrix));

const getContentExtent = (node: CompositeNode) => {
  const { content } = node;

  if (content.kind === "image") {
    return { height: content.height, width: content.width, x: 0, y: 0 };
  }

  if (content.kind === "svg") {
    const { bounds } = content;
    return {
      height: bounds.height,
      width: bounds.width,
      x: bounds.minX,
      y: bounds.minY,
    };
  }

  return null;
};
