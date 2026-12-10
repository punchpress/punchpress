import type { CompositeNode } from "@punchpress/engine";
import { getCanvas2dRasterDisplay } from "../../../platform/raster/canvas2d-raster-runtime";

type ImageContent = Extract<CompositeNode["content"], { kind: "image" }>;

export interface RasterSource {
  display: { height: number; width: number; x: number; y: number };
  sampleWidth: number;
  source: CanvasImageSource;
}

export interface MaskSource {
  bounds: { height: number; width: number; x: number; y: number };
  canvas: OffscreenCanvas;
}

const MAX_IMAGES = 64;

interface MaskEntry {
  canvas: OffscreenCanvas;
  data: Uint8ClampedArray;
  // Plane rects changed since the canvas was last written; null = all.
  dirty: { height: number; width: number; x: number; y: number }[] | null;
  edits: number;
}

// Everything the compositor draws from that outlives one paint: resident
// rasters, decoded images, and an alpha canvas per layer mask plane kept in
// step with the plane by dirty rect. One per editor, shared by composites.
export class CompositeSources {
  private readonly editor;
  private readonly images = new Map<string, HTMLImageElement | null>();
  private readonly masks = new Map<string, MaskEntry>();
  private readonly listeners = new Set<() => void>();
  private readonly releaseMaskPixels: () => void;

  constructor(editor) {
    this.editor = editor;
    this.releaseMaskPixels = editor.subscribeMaskPixels((nodeId, rect) => {
      const entry = this.masks.get(nodeId);

      if (entry?.dirty) {
        if (rect) {
          entry.dirty.push(rect);
        } else {
          entry.dirty = null;
        }
      }
    });
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  dispose() {
    this.releaseMaskPixels();
  }

  // The resident Canvas2D surface, or the decoded source until it exists.
  getRaster(nodeId: string, content: ImageContent): RasterSource | null {
    const sourceBounds = {
      height: content.base.height,
      width: content.base.width,
      x: content.base.minX,
      y: content.base.minY,
    };
    const presentation = this.editor.rasterSurface?.getPresentation?.(nodeId);

    if (presentation) {
      return {
        display: getCanvas2dRasterDisplay(presentation, sourceBounds),
        sampleWidth: presentation.canvas.width,
        source: presentation.canvas,
      };
    }

    const image = content.src ? this.getImage(content.src) : null;

    return image
      ? {
          display: sourceBounds,
          sampleWidth: image.naturalWidth,
          source: image,
        }
      : null;
  }

  getSvg(markup: string) {
    return this.getImage(
      `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
    );
  }

  // The mask plane as an alpha canvas (RGB 0, A = value).
  getMask(nodeId: string): MaskSource | null {
    const plane = this.editor.getMaskPixels(nodeId);

    if (!plane) {
      this.masks.delete(nodeId);
      return null;
    }

    const { bounds, data } = plane;
    const edits = this.editor.maskSurfaces.getEditCount(plane);
    let entry = this.masks.get(nodeId);

    if (
      !entry ||
      entry.data !== data ||
      entry.canvas.width !== bounds.width ||
      entry.canvas.height !== bounds.height
    ) {
      entry = {
        canvas: new OffscreenCanvas(bounds.width, bounds.height),
        data,
        dirty: null,
        edits: -1,
      };
      this.masks.set(nodeId, entry);
    }

    if (entry.edits !== edits || entry.dirty?.length) {
      writeMask(entry, bounds);
      entry.edits = edits;
      entry.dirty = [];
    }

    return { bounds, canvas: entry.canvas };
  }

  // Decoded on first ask; a paint before the decode skips the source and
  // the decode repaints. The oldest entries go first past the cap.
  private getImage(src: string) {
    if (this.images.has(src)) {
      return this.images.get(src) ?? null;
    }

    const image = new Image();

    this.images.set(src, null);

    for (const key of this.images.keys()) {
      if (this.images.size <= MAX_IMAGES) {
        break;
      }
      this.images.delete(key);
    }

    image.decoding = "async";
    image.src = src;
    image
      .decode()
      .then(() => {
        if (this.images.has(src)) {
          this.images.set(src, image);
          this.notify();
        }
      })
      .catch(() => undefined);

    return null;
  }

  private notify() {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

const writeMask = (
  entry: MaskEntry,
  bounds: { height: number; width: number }
) => {
  const context = entry.canvas.getContext("2d");

  if (!context) {
    return;
  }

  const rects = entry.dirty?.length
    ? entry.dirty
    : [{ height: bounds.height, width: bounds.width, x: 0, y: 0 }];

  for (const rect of rects) {
    const image = new ImageData(rect.width, rect.height);

    for (let row = 0; row < rect.height; row += 1) {
      const offset = (rect.y + row) * bounds.width + rect.x;

      for (let column = 0; column < rect.width; column += 1) {
        image.data[(row * rect.width + column) * 4 + 3] =
          entry.data[offset + column];
      }
    }

    context.putImageData(image, rect.x, rect.y);
  }
};

const sourcesByEditor = new WeakMap<object, CompositeSources>();

export const getCompositeSources = (editor) => {
  let sources = sourcesByEditor.get(editor);

  if (!sources) {
    sources = new CompositeSources(editor);
    sourcesByEditor.set(editor, sources);
  }

  return sources;
};
