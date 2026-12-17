import type {
  AppearanceObject,
  Bounds,
  Editor,
  Paint,
} from "@punchpress/engine";

const path2dCache = new WeakMap<object, Map<string, Path2D>>();
const imageCache = new Map<string, HTMLImageElement>();
const imagePendingCallbacks = new Map<string, Set<() => void>>();

const getCachedPath2d = (owner: object, d: string): Path2D | null => {
  if (!d) {
    return null;
  }

  let map = path2dCache.get(owner);
  if (!map) {
    map = new Map();
    path2dCache.set(owner, map);
  }

  let path = map.get(d);
  if (!path) {
    path = new Path2D(d);
    map.set(d, path);
  }

  return path;
};

const getCachedImage = (
  src: string,
  onLoad: () => void
): HTMLImageElement | null => {
  if (!src) {
    return null;
  }

  const existing = imageCache.get(src);
  if (existing) {
    if (existing.complete && existing.naturalWidth > 0) {
      return existing;
    }

    const callbacks = imagePendingCallbacks.get(src);
    if (callbacks) {
      callbacks.add(onLoad);
    }
    return null;
  }

  const image = new Image();
  const callbacks = new Set<() => void>([onLoad]);
  imagePendingCallbacks.set(src, callbacks);
  imageCache.set(src, image);
  image.onload = () => {
    const waiting = imagePendingCallbacks.get(src);
    imagePendingCallbacks.delete(src);
    if (waiting) {
      for (const callback of waiting) {
        callback();
      }
    }
  };
  image.onerror = () => {
    imagePendingCallbacks.delete(src);
  };
  image.src = src;

  return image.complete && image.naturalWidth > 0 ? image : null;
};

const toCanvasPaint = (
  ctx: CanvasRenderingContext2D,
  paint: Paint,
  box: Bounds | null
): CanvasGradient | string | null => {
  if (paint.kind === "solid") {
    return paint.color;
  }

  if (!box) {
    return paint.stops[0]?.color ?? null;
  }

  if (paint.kind === "linear-gradient") {
    const x0 = box.minX + box.width * paint.start.x;
    const y0 = box.minY + box.height * paint.start.y;
    const x1 = box.minX + box.width * paint.end.x;
    const y1 = box.minY + box.height * paint.end.y;
    const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const stop of paint.stops) {
      gradient.addColorStop(Math.max(0, Math.min(1, stop.offset)), stop.color);
    }
    return gradient;
  }

  return null;
};

const paintAppearanceObject = (
  ctx: CanvasRenderingContext2D,
  obj: AppearanceObject
) => {
  if (obj.opacity <= 0 || obj.paths.length === 0) {
    return;
  }

  const prevAlpha = ctx.globalAlpha;
  ctx.globalAlpha = prevAlpha * obj.opacity;

  for (const draw of obj.draws) {
    if (draw.opacity <= 0) {
      continue;
    }

    const drawAlpha = ctx.globalAlpha;
    ctx.globalAlpha = drawAlpha * draw.opacity;

    for (const entry of obj.paths) {
      const path2d = getCachedPath2d(obj, entry.d);
      if (!path2d) {
        continue;
      }

      const paintStyle = toCanvasPaint(
        ctx,
        draw.paint,
        entry.paintBox ?? entry.bounds ?? obj.paintBox
      );
      if (!paintStyle) {
        continue;
      }

      if (entry.layoutMatrix) {
        ctx.save();
        const m = entry.layoutMatrix;
        ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
      }

      if (draw.kind === "fill") {
        ctx.fillStyle = paintStyle;
        ctx.fill(path2d, entry.fillRule ?? "nonzero");
      } else if (draw.width > 0) {
        ctx.strokeStyle = paintStyle;
        ctx.lineWidth = draw.width;
        ctx.lineCap = draw.cap;
        ctx.lineJoin = draw.join;
        ctx.miterLimit = draw.miterLimit;
        ctx.stroke(path2d);
      }

      if (entry.layoutMatrix) {
        ctx.restore();
      }
    }

    ctx.globalAlpha = drawAlpha;
  }

  ctx.globalAlpha = prevAlpha;
};

export const paintNodeSubtreeToContext = (
  editor: Editor,
  ctx: CanvasRenderingContext2D,
  nodeId: string,
  onAsyncAssetReady: () => void
) => {
  const node = editor.nodes.get(nodeId);
  if (!node || node.visible === false || node.type === "empty") {
    return;
  }

  const opacity = typeof node.opacity === "number" ? node.opacity : 1;
  if (opacity <= 0) {
    return;
  }

  ctx.save();
  ctx.globalAlpha *= opacity;

  if (node.type === "group") {
    const localBounds = editor.nodes.getLocalTransformBounds(node.id);
    if (localBounds) {
      const m = editor.nodes.getLocalMatrix(node, localBounds);
      ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    }

    for (const childId of editor.nodes.getChildIds(node.id)) {
      paintNodeSubtreeToContext(editor, ctx, childId, onAsyncAssetReady);
    }
    ctx.restore();
    return;
  }

  const geometry = editor.nodes.getRenderGeometry(node.id);
  const bbox = geometry?.bbox ?? editor.nodes.getRenderFrame(node.id)?.bounds;

  if (bbox) {
    const m = editor.nodes.getLocalMatrix(node, bbox);
    ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
  }

  if (node.type === "image") {
    const resident = editor.rasterSurface?.getPresentation?.(node.id);
    if (resident?.canvas) {
      ctx.drawImage(resident.canvas, 0, 0, node.width, node.height);
    } else if (node.src) {
      const image = getCachedImage(node.src, onAsyncAssetReady);
      if (image) {
        ctx.drawImage(image, 0, 0, node.width, node.height);
      }
    }
    ctx.restore();
    return;
  }

  const fallbackText = editor.nodes.fonts.getTextFallbackPreview(
    node,
    geometry
  );
  if (fallbackText) {
    const primaryPaint = editor.appearance.getNodePrimaryPaint(node);
    if (primaryPaint?.fill) {
      ctx.fillStyle = primaryPaint.fill;
      ctx.font = `${fallbackText.fontSize}px ${fallbackText.fontFamily || "sans-serif"}`;
      ctx.textBaseline = "top";
      ctx.fillText(fallbackText.text, 0, 0);
    }
    ctx.restore();
    return;
  }

  const objects = editor.appearance.buildObjects(node, geometry);
  for (const obj of objects) {
    paintAppearanceObject(ctx, obj);
  }

  ctx.restore();
};
