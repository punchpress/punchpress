import {
  defaultExportRasterCapabilities,
  type ExportRasterCapabilities,
  evictByBytes,
  evictByCount,
  releaseCanvas,
  touchMap,
} from "./export-cache-utils";
import type { ExportSettings } from "./export-plan";

export type { ExportRasterCapabilities } from "./export-cache-utils";

export interface RawEncodedEntry {
  bytes: Uint8Array<ArrayBuffer>;
  mimeType: string;
}

interface DecodedSvgEntry {
  image: HTMLImageElement;
  url: string;
}

const JPEG_FALLBACK_BACKGROUND = "#ffffff";
const MAX_DECODED_SVGS = 16;
const MAX_CACHED_CANVASES = 2;
const MAX_RAW_CACHE_BYTES = 160 * 1024 * 1024;
const THUMBNAIL_MAX_WIDTH = 80;
const THUMBNAIL_MAX_HEIGHT = 64;

export class ExportRasterCache {
  private readonly capabilities: ExportRasterCapabilities;
  private readonly decodedSvgs = new Map<string, DecodedSvgEntry>();
  private readonly decodedPending = new Map<
    string,
    Promise<HTMLImageElement>
  >();
  private readonly nativeCanvases = new Map<string, HTMLCanvasElement>();
  private readonly renderedCanvases = new Map<string, HTMLCanvasElement>();
  private readonly rawEncoded = new Map<string, RawEncodedEntry>();
  private readonly rawPending = new Map<string, Promise<RawEncodedEntry>>();
  private epoch = 0;

  constructor(
    capabilities: ExportRasterCapabilities = defaultExportRasterCapabilities
  ) {
    this.capabilities = capabilities;
  }

  hasRawEncoded(rawKey: string) {
    return this.rawEncoded.has(rawKey);
  }

  async renderThumbnailBlob(
    artKey: string,
    svg: string,
    sourceWidth: number,
    sourceHeight: number
  ) {
    const image = await this.getDecodedSvg(artKey, svg);
    const scale = Math.min(
      THUMBNAIL_MAX_WIDTH / Math.max(1, sourceWidth),
      THUMBNAIL_MAX_HEIGHT / Math.max(1, sourceHeight),
      1
    );
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));
    const context = this.capabilities.createCanvas(width, height, "srgb");
    try {
      context.drawImage(image, 0, 0, width, height);
      return await this.capabilities.encodeCanvas(
        context.canvas,
        "image/png",
        0.92
      );
    } finally {
      releaseCanvas(context.canvas);
    }
  }

  getRawEncoded({
    artKey,
    format,
    getSvg,
    height,
    keepRawKeys,
    quality,
    rawKey,
    resampling,
    colorSpace,
    width,
  }: {
    artKey: string;
    colorSpace: PredefinedColorSpace;
    format: "jpg" | "png";
    getSvg: () => Promise<string>;
    height: number;
    keepRawKeys?: ReadonlySet<string>;
    quality: number;
    rawKey: string;
    resampling: ExportSettings["resampling"];
    width: number;
  }): Promise<RawEncodedEntry> {
    const cached = this.rawEncoded.get(rawKey);
    if (cached) {
      touchMap(this.rawEncoded, rawKey, cached);
      return Promise.resolve(cached);
    }
    const existing = this.rawPending.get(rawKey);
    if (existing) return existing;

    const runEpoch = this.epoch;
    const promise = (async () => {
      if (format === "jpg" && !(quality >= 1 && quality <= 100)) {
        throw new RangeError("JPEG quality must be between 1 and 100.");
      }

      const svg = await getSvg();
      const fill = format === "jpg" ? JPEG_FALLBACK_BACKGROUND : null;
      const mimeType = format === "jpg" ? "image/jpeg" : "image/png";
      const retain = format === "jpg";
      const canvas = await this.getRenderedCanvas({
        artKey,
        colorSpace,
        fill,
        height,
        resampling,
        retain,
        svg,
        width,
      });

      let blob: Blob;
      try {
        blob = await this.capabilities.encodeCanvas(
          canvas,
          mimeType,
          quality / 100
        );
      } finally {
        if (!retain) releaseCanvas(canvas);
      }

      const bytes = new Uint8Array(await blob.arrayBuffer());
      const entry: RawEncodedEntry = { bytes, mimeType: blob.type };
      if (this.epoch === runEpoch) {
        touchMap(this.rawEncoded, rawKey, entry);
        evictByBytes(
          this.rawEncoded,
          MAX_RAW_CACHE_BYTES,
          (item) => item.bytes.byteLength,
          keepRawKeys
        );
      }
      return entry;
    })().finally(() => {
      if (this.rawPending.get(rawKey) === promise) {
        this.rawPending.delete(rawKey);
      }
    });

    this.rawPending.set(rawKey, promise);
    return promise;
  }

  clear() {
    this.epoch += 1;
    for (const entry of this.decodedSvgs.values()) {
      this.capabilities.revokeUrl(entry.url);
    }
    for (const canvas of this.nativeCanvases.values()) {
      releaseCanvas(canvas);
    }
    for (const canvas of this.renderedCanvases.values()) {
      releaseCanvas(canvas);
    }
    this.decodedSvgs.clear();
    this.decodedPending.clear();
    this.nativeCanvases.clear();
    this.renderedCanvases.clear();
    this.rawEncoded.clear();
    this.rawPending.clear();
  }

  private getDecodedSvg(artKey: string, svg: string) {
    const cached = this.decodedSvgs.get(artKey);
    if (cached) {
      touchMap(this.decodedSvgs, artKey, cached);
      return Promise.resolve(cached.image);
    }
    const existing = this.decodedPending.get(artKey);
    if (existing) return existing;

    const runEpoch = this.epoch;
    const promise = this.capabilities
      .decodeSvg(svg)
      .then((entry) => {
        if (this.epoch !== runEpoch) {
          this.capabilities.revokeUrl(entry.url);
          return entry.image;
        }
        touchMap(this.decodedSvgs, artKey, entry);
        evictByCount(this.decodedSvgs, MAX_DECODED_SVGS, (item) =>
          this.capabilities.revokeUrl(item.url)
        );
        return entry.image;
      })
      .finally(() => {
        if (this.decodedPending.get(artKey) === promise) {
          this.decodedPending.delete(artKey);
        }
      });

    this.decodedPending.set(artKey, promise);
    return promise;
  }

  private getNativeCanvas(
    artKey: string,
    image: HTMLImageElement,
    colorSpace: PredefinedColorSpace
  ) {
    const key = `${artKey}|${colorSpace}`;
    const cached = this.nativeCanvases.get(key);
    if (cached) {
      touchMap(this.nativeCanvases, key, cached);
      return cached;
    }
    const context = this.capabilities.createCanvas(
      image.naturalWidth,
      image.naturalHeight,
      colorSpace
    );
    context.drawImage(image, 0, 0, image.naturalWidth, image.naturalHeight);
    touchMap(this.nativeCanvases, key, context.canvas);
    evictByCount(this.nativeCanvases, MAX_CACHED_CANVASES, releaseCanvas);
    return context.canvas;
  }

  private async getRenderedCanvas({
    artKey,
    colorSpace,
    fill,
    height,
    resampling,
    retain,
    svg,
    width,
  }: {
    artKey: string;
    colorSpace: PredefinedColorSpace;
    fill: string | null;
    height: number;
    resampling: ExportSettings["resampling"];
    retain: boolean;
    svg: string;
    width: number;
  }) {
    const canvasKey = `${artKey}|${width}x${height}|${fill ?? ""}|${resampling}|${colorSpace}`;
    if (retain) {
      const cached = this.renderedCanvases.get(canvasKey);
      if (cached) {
        touchMap(this.renderedCanvases, canvasKey, cached);
        return cached;
      }
    }

    const image = await this.getDecodedSvg(artKey, svg);
    const context = this.capabilities.createCanvas(width, height, colorSpace);
    if (fill) {
      context.fillStyle = fill;
      context.fillRect(0, 0, width, height);
    }

    let source: CanvasImageSource = image;
    if (
      resampling !== "auto" &&
      image.naturalWidth > 0 &&
      image.naturalHeight > 0 &&
      (image.naturalWidth !== width || image.naturalHeight !== height)
    ) {
      source = this.getNativeCanvas(artKey, image, colorSpace);
    }

    context.imageSmoothingEnabled = resampling !== "pixelated";
    context.imageSmoothingQuality = "high";
    context.drawImage(source, 0, 0, width, height);

    if (retain) {
      touchMap(this.renderedCanvases, canvasKey, context.canvas);
      evictByCount(this.renderedCanvases, MAX_CACHED_CANVASES, releaseCanvas);
    }

    return context.canvas;
  }
}
