import type {
  CompositeNode,
  CompositePlan,
  CompositeUnit,
  Editor,
} from "@punchpress/engine";
import { getCanvas2dRasterDisplay } from "../../../platform/raster/canvas2d-raster-display";
import { type MaskUploadEntry, writeMask } from "./composite-mask-upload";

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

const SPARE_IMAGES = 32;

type MaskEntry = MaskUploadEntry;

export class CompositeSources {
  private readonly editor;
  private readonly images = new Map<string, HTMLImageElement | null>();
  private readonly masks = new Map<string, MaskEntry>();
  private readonly listeners = new Set<() => void>();
  private readonly plans = new Map<CompositePlan, number>();

  constructor(editor: Editor) {
    this.editor = editor;
    editor.appearance.masks.subscribePixels((nodeId: string, rect) => {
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

  getMask(nodeId: string): MaskSource | null {
    const plane = this.editor.appearance.masks.getPixels(nodeId);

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

  private evictMasks() {
    for (const nodeId of this.masks.keys()) {
      const node = this.editor.nodes.get(nodeId);
      const bounds = node && "mask" in node ? node.mask?.bounds : undefined;

      if (!(bounds?.width && bounds.height)) {
        this.masks.delete(nodeId);
      }
    }
  }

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
      .catch((error) => {
        console.warn("[composite] failed to decode image source", error);
      });

    return null;
  }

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

const sourcesByEditor = new WeakMap<object, CompositeSources>();

export const getCompositeSources = (editor: Editor) => {
  let sources = sourcesByEditor.get(editor);

  if (!sources) {
    sources = new CompositeSources(editor);
    sourcesByEditor.set(editor, sources);
  }

  return sources;
};
