export interface CompositeLayer {
  canvas: OffscreenCanvas;
  context: OffscreenCanvasRenderingContext2D;
}

type Context2d = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const BUCKET = 128;
const MAX_FREE_LAYERS = 16;

export class CompositeLayers {
  private readonly free = new Map<string, CompositeLayer[]>();
  height = 0;
  width = 0;

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
  }

  acquire(): CompositeLayer {
    const layer =
      this.free.get(`${roundUp(this.width)}x${roundUp(this.height)}`)?.pop() ??
      this.create();

    reset(layer.context);
    layer.context.clearRect(0, 0, this.width, this.height);
    return layer;
  }

  release(layer: CompositeLayer) {
    const size = `${layer.canvas.width}x${layer.canvas.height}`;
    const free = this.free.get(size) ?? [];

    this.free.delete(size);
    this.free.set(size, free);
    free.push(layer);

    let count = 0;

    for (const layers of this.free.values()) {
      count += layers.length;
    }

    for (const [key, layers] of this.free) {
      if (count <= MAX_FREE_LAYERS) {
        break;
      }

      count -= layers.length;
      this.free.delete(key);
    }
  }

  fill(layer: CompositeLayer) {
    layer.context.fillRect(0, 0, this.width, this.height);
  }

  draw(target: Context2d, layer: CompositeLayer, x = 0) {
    target.drawImage(
      layer.canvas,
      0,
      0,
      this.width,
      this.height,
      x,
      0,
      this.width,
      this.height
    );
  }

  private create(): CompositeLayer {
    const canvas = new OffscreenCanvas(
      roundUp(this.width),
      roundUp(this.height)
    );
    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Could not create a composite layer.");
    }

    return { canvas, context };
  }
}

const roundUp = (size: number) =>
  Math.max(BUCKET, Math.ceil(size / BUCKET) * BUCKET);

export const reset = (
  context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
) => {
  context.resetTransform();
  context.globalAlpha = 1;
  context.globalCompositeOperation = "source-over";
  context.filter = "none";
  context.fillStyle = "#000000";
  context.imageSmoothingEnabled = true;
  context.shadowBlur = 0;
  context.shadowColor = "rgba(0, 0, 0, 0)";
  context.shadowOffsetX = 0;
  context.shadowOffsetY = 0;
};

const layersByEditor = new WeakMap<object, CompositeLayers>();

export const getCompositeLayers = (editor: object) => {
  let layers = layersByEditor.get(editor);

  if (!layers) {
    layers = new CompositeLayers();
    layersByEditor.set(editor, layers);
  }

  return layers;
};
