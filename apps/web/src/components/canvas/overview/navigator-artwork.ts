import type { Editor } from "@punchpress/engine";
import { getArtboardBitmapCache } from "./artboard-bitmap-cache";
import { createOverviewRasters } from "./overview-rasters";
import { paintNodeSubtreeToContext } from "./paint-canvas2d-node";

export const mapWidth = 176;
export const mapHeight = 112;
const frameBudgetMs = 5;

export const renderNavigator = (
  editor: Editor,
  canvas: HTMLCanvasElement,
  map: { ids: string[]; scale: number; left: number; top: number }
) => {
  const cache = getArtboardBitmapCache(editor);
  const buffer = document.createElement("canvas");
  buffer.width = mapWidth * 2;
  buffer.height = mapHeight * 2;
  const context = buffer.getContext("2d");
  const output = canvas.getContext("2d");
  if (!context || !output) return;

  let next = 0;
  let frame = 0;
  let dirty = false;
  const invalidate = () => {
    dirty = true;
    if (!frame) frame = requestAnimationFrame(paint);
  };
  let rasters = createOverviewRasters(editor, invalidate);

  const paint = () => {
    if (dirty) {
      dirty = false;
      next = 0;
      rasters.dispose();
      rasters = createOverviewRasters(editor, invalidate);
      context.resetTransform();
      context.clearRect(0, 0, buffer.width, buffer.height);
    }
    const scale = 2 * map.scale;
    context.setTransform(scale, 0, 0, scale, 2 * map.left, 2 * map.top);
    const deadline = performance.now() + frameBudgetMs;
    while (next < map.ids.length) {
      const id = map.ids[next++];
      if (editor.nodes.get(id)?.type === "artboard") {
        const bounds = editor.nodes.getWorldBounds(id);
        const bitmap = cache.getOrPaint(
          editor,
          id,
          bounds ? Math.max(bounds.width, bounds.height) * scale : 0
        );
        if (bitmap && bounds) {
          context.fillStyle = "#ffffff";
          context.fillRect(
            bounds.minX,
            bounds.minY,
            bounds.width,
            bounds.height
          );
          context.drawImage(
            bitmap.canvas,
            bounds.minX,
            bounds.minY,
            bounds.width,
            bounds.height
          );
          context.strokeStyle = "rgb(127 127 127 / 28%)";
          context.lineWidth = 1 / scale;
          context.strokeRect(
            bounds.minX,
            bounds.minY,
            bounds.width,
            bounds.height
          );
        }
      } else {
        paintNodeSubtreeToContext(editor, context, id, rasters.draw);
      }
      if (performance.now() >= deadline && next < map.ids.length) {
        frame = requestAnimationFrame(paint);
        return;
      }
    }
    output.clearRect(0, 0, canvas.width, canvas.height);
    output.imageSmoothingQuality = "high";
    output.drawImage(buffer, 0, 0, canvas.width, canvas.height);
    frame = 0;
  };

  const unsubscribe = cache.subscribe(invalidate);
  frame = requestAnimationFrame(paint);
  return () => {
    unsubscribe();
    cancelAnimationFrame(frame);
    rasters.dispose();
  };
};
