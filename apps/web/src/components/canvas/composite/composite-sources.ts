import type {
  CompositeNode,
  CompositePlan,
  CompositeUnit,
} from "@punchpress/engine";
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

// Decoded images kept past what mounted composites need.
const SPARE_IMAGES = 32;
// Bytes per putImageData band, so a full upload never holds a second
// full-size RGBA copy of a large mask.
const UPLOAD_BAND_BYTES = 4 * 1024 * 1024;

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
  // Least recently used first; null until decoded.
  private readonly images = new Map<string, HTMLImageElement | null>();
  private readonly masks = new Map<string, MaskEntry>();
  private readonly listeners = new Set<() => void>();
  private readonly plans = new Map<CompositePlan, number>();

  constructor(editor) {
    this.editor = editor;
    editor.subscribeMaskPixels((nodeId, rect) => {
      const entry = this.masks.get(nodeId);

      if (entry?.dirty) {
        if (rect) {
          entry.dirty.push(rect);
        } else {
          entry.dirty = null;
        }
      }
    });
    editor.sessionStore.subscribe((state, previous) => {
      if (state.nodes !== previous.nodes) {
        this.evictMasks();
      }
    });
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  // A mounted composite's plan: its images stay decoded while it is held,
  // so painting one composite never evicts what another needs.
  retain(plan: CompositePlan) {
    this.plans.set(plan, (this.plans.get(plan) ?? 0) + 1);

    return () => {
      const count = (this.plans.get(plan) ?? 1) - 1;

      if (count > 0) {
        this.plans.set(plan, count);
      } else {
        this.plans.delete(plan);
      }
    };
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
    return this.getImage(markup);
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
      // Drop the old backing before allocating its replacement.
      this.masks.delete(nodeId);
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

  // Alpha canvases of masks that no longer exist (deleted nodes, removed or
  // reset masks, a replaced document).
  private evictMasks() {
    for (const nodeId of this.masks.keys()) {
      const bounds = this.editor.getNode(nodeId)?.mask?.bounds;

      if (!(bounds?.width && bounds.height)) {
        this.masks.delete(nodeId);
      }
    }
  }

  // Decoded on first ask; a paint before the decode skips the source and the
  // decode repaints. `key` is a URL, or SVG markup.
  private getImage(key: string) {
    if (this.images.has(key)) {
      const image = this.images.get(key) ?? null;

      this.images.delete(key);
      this.images.set(key, image);
      return image;
    }

    const image = new Image();

    this.images.set(key, null);
    this.evictImages();
    image.decoding = "async";
    image.src = key.startsWith("<")
      ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(key)}`
      : key;
    image
      .decode()
      .then(() => {
        if (this.images.has(key)) {
          this.images.set(key, image);
          this.notify();
        }
      })
      .catch(() => undefined);

    return null;
  }

  // Least recently used images past the spare allowance, never one a
  // mounted composite paints: evicting those would re-decode and repaint
  // forever.
  private evictImages() {
    if (this.images.size <= SPARE_IMAGES) {
      return;
    }

    const needed = new Set<string>();

    for (const plan of this.plans.keys()) {
      collectImageKeys(plan.unit, needed);
    }

    for (const key of this.images.keys()) {
      if (this.images.size <= needed.size + SPARE_IMAGES) {
        break;
      }

      if (!needed.has(key)) {
        this.images.delete(key);
      }
    }
  }

  private notify() {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

const collectImageKeys = (unit: CompositeUnit, keys: Set<string>) => {
  for (const node of unit.kind === "node"
    ? [unit.node]
    : [unit.base, ...unit.clipped]) {
    const { content } = node;

    if (content.kind === "svg") {
      keys.add(content.markup);
    } else if (content.kind === "image" && content.src) {
      keys.add(content.src);
    } else if (content.kind === "group") {
      for (const child of content.units) {
        collectImageKeys(child, keys);
      }
    }
  }
};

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
    const band = Math.max(
      1,
      Math.min(rect.height, Math.floor(UPLOAD_BAND_BYTES / (rect.width * 4)))
    );
    let image: ImageData | null = null;

    for (let top = 0; top < rect.height; top += band) {
      const rows = Math.min(band, rect.height - top);

      if (image?.height !== rows) {
        image = new ImageData(rect.width, rows);
      }

      for (let row = 0; row < rows; row += 1) {
        const offset = (rect.y + top + row) * bounds.width + rect.x;

        for (let column = 0; column < rect.width; column += 1) {
          image.data[(row * rect.width + column) * 4 + 3] =
            entry.data[offset + column];
        }
      }

      context.putImageData(image, rect.x, rect.y + top);
    }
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
