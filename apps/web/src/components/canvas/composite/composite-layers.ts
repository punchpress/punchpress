export interface CompositeLayer {
  canvas: OffscreenCanvas;
  context: OffscreenCanvasRenderingContext2D;
}

type Context2d = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

// Scratch bitmaps for one paint region (the whole composite canvas, or a
// stroke's dirty rect). Each paint step takes a cleared layer and gives it
// back, so nesting depth bounds the pool. Backings round up to a bucket so
// dirty rects of similar size reuse them, and stay close to the region:
// copying a canvas snapshots its whole backing, so oversized backings make
// every small copy slow.
export class CompositeLayers {
  private free: CompositeLayer[] = [];
  private bucket = "";
  height = 0;
  width = 0;

  resize(width: number, height: number) {
    const bucket = `${roundUp(width)}x${roundUp(height)}`;

    if (bucket !== this.bucket) {
      this.free = [];
      this.bucket = bucket;
    }

    this.width = width;
    this.height = height;
  }

  acquire(): CompositeLayer {
    const layer = this.free.pop() ?? this.create();

    reset(layer.context);
    layer.context.clearRect(0, 0, this.width, this.height);
    return layer;
  }

  release(layer: CompositeLayer) {
    if (
      layer.canvas.width === roundUp(this.width) &&
      layer.canvas.height === roundUp(this.height)
    ) {
      this.free.push(layer);
    }
  }

  fill(layer: CompositeLayer) {
    layer.context.fillRect(0, 0, this.width, this.height);
  }

  // The layer's region onto `target`, offset by `x`.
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

const BUCKET = 128;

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
