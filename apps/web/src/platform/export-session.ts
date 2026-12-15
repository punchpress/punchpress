import type { Editor } from "@punchpress/engine";
import { addJpegMetadata } from "@punchpress/render/jpeg-metadata";
import { addPngMetadata } from "@punchpress/render/png-metadata";
import {
  evictByBytes,
  getArtworkKey,
  getJobBlobKey,
  getRawJobKey,
  touchMap,
} from "./export-cache-utils";
import type { ExportJob, ExportSettings, ExportSource } from "./export-plan";
import {
  ExportRasterCache,
  type ExportRasterCapabilities,
} from "./export-raster-cache";

export interface ExportArtwork {
  height: number;
  previewUrl: string;
  svg: string;
  width: number;
}

export interface PrepareJobRetention {
  blobKeys?: ReadonlySet<string>;
  rawKeys?: ReadonlySet<string>;
}

const MAX_BLOB_CACHE_BYTES = 160 * 1024 * 1024;

export class ExportSession {
  private readonly editor: Editor;
  private readonly raster: ExportRasterCache;
  private readonly artworks = new Map<string, ExportArtwork>();
  private readonly artworkPending = new Map<string, Promise<ExportArtwork>>();
  private readonly finalBlobs = new Map<string, Blob>();
  private readonly finalPending = new Map<string, Promise<Blob>>();
  private readonly thumbnails = new Map<string, string>();
  private readonly thumbnailPending = new Map<string, Promise<string>>();
  private epoch = 0;

  constructor(editor: Editor, capabilities?: ExportRasterCapabilities) {
    this.editor = editor;
    this.raster = new ExportRasterCache(capabilities);
  }

  getCachedArtwork(source: ExportSource, transparent: boolean) {
    return this.artworks.get(getArtworkKey(source, transparent));
  }

  getCachedBlob(
    job: ExportJob,
    settings: ExportSettings,
    transparent: boolean
  ) {
    return this.finalBlobs.get(getJobBlobKey(job, settings, transparent));
  }

  getCachedThumbnail(source: ExportSource, transparent: boolean) {
    return this.thumbnails.get(getArtworkKey(source, transparent));
  }

  hasRawEncoded(
    job: ExportJob,
    settings: ExportSettings,
    transparent: boolean
  ) {
    if (settings.format === "svg") {
      return this.artworks.has(getArtworkKey(job.source, transparent));
    }
    return this.raster.hasRawEncoded(getRawJobKey(job, settings, transparent));
  }

  getArtwork(
    source: ExportSource,
    transparent: boolean
  ): Promise<ExportArtwork> {
    const key = getArtworkKey(source, transparent);
    const cached = this.artworks.get(key);
    if (cached) return Promise.resolve(cached);
    const existing = this.artworkPending.get(key);
    if (existing) return existing;

    const runEpoch = this.epoch;
    const promise = this.editor.document
      .exportLayers(source.ids, { transparent })
      .then((result) => {
        const previewUrl = URL.createObjectURL(
          new Blob(
            [result.svg.replace("<svg ", '<svg preserveAspectRatio="none" ')],
            { type: "image/svg+xml" }
          )
        );
        const entry: ExportArtwork = { ...result, previewUrl };
        if (this.epoch !== runEpoch) {
          URL.revokeObjectURL(previewUrl);
          return entry;
        }
        this.artworks.set(key, entry);
        return entry;
      })
      .finally(() => {
        if (this.artworkPending.get(key) === promise) {
          this.artworkPending.delete(key);
        }
      });

    this.artworkPending.set(key, promise);
    return promise;
  }

  getThumbnail(source: ExportSource, transparent: boolean): Promise<string> {
    const key = getArtworkKey(source, transparent);
    const cached = this.thumbnails.get(key);
    if (cached) return Promise.resolve(cached);
    const existing = this.thumbnailPending.get(key);
    if (existing) return existing;

    const runEpoch = this.epoch;
    const promise = (async () => {
      const artwork = await this.getArtwork(source, transparent);
      const blob = await this.raster.renderThumbnailBlob(
        key,
        artwork.svg,
        artwork.width,
        artwork.height
      );
      const url = URL.createObjectURL(blob);
      if (this.epoch !== runEpoch) {
        URL.revokeObjectURL(url);
        return url;
      }
      this.thumbnails.set(key, url);
      return url;
    })().finally(() => {
      if (this.thumbnailPending.get(key) === promise) {
        this.thumbnailPending.delete(key);
      }
    });

    this.thumbnailPending.set(key, promise);
    return promise;
  }

  prepareJob(
    job: ExportJob,
    settings: ExportSettings,
    transparent: boolean,
    retention?: PrepareJobRetention
  ): Promise<Blob> {
    const blobKey = getJobBlobKey(job, settings, transparent);
    const cached = this.finalBlobs.get(blobKey);
    if (cached) {
      touchMap(this.finalBlobs, blobKey, cached);
      return Promise.resolve(cached);
    }
    const existing = this.finalPending.get(blobKey);
    if (existing) return existing;

    const runEpoch = this.epoch;
    const promise = this.buildJobBlob(job, settings, transparent, retention)
      .then((blob) => {
        if (this.epoch === runEpoch) {
          touchMap(this.finalBlobs, blobKey, blob);
          evictByBytes(
            this.finalBlobs,
            MAX_BLOB_CACHE_BYTES,
            (item) => item.size,
            retention?.blobKeys
          );
        }
        return blob;
      })
      .finally(() => {
        if (this.finalPending.get(blobKey) === promise) {
          this.finalPending.delete(blobKey);
        }
      });

    this.finalPending.set(blobKey, promise);
    return promise;
  }

  clear() {
    this.epoch += 1;
    this.raster.clear();
    for (const artwork of this.artworks.values()) {
      URL.revokeObjectURL(artwork.previewUrl);
    }
    for (const url of this.thumbnails.values()) {
      URL.revokeObjectURL(url);
    }
    this.artworks.clear();
    this.artworkPending.clear();
    this.finalBlobs.clear();
    this.finalPending.clear();
    this.thumbnails.clear();
    this.thumbnailPending.clear();
  }

  private async buildJobBlob(
    job: ExportJob,
    settings: ExportSettings,
    transparent: boolean,
    retention?: PrepareJobRetention
  ): Promise<Blob> {
    if (settings.format === "svg") {
      const artwork = await this.getArtwork(job.source, transparent);
      return new Blob([artwork.svg], { type: "image/svg+xml" });
    }

    const artKey = getArtworkKey(job.source, transparent);
    const rawKey = getRawJobKey(job, settings, transparent);
    const raw = await this.raster.getRawEncoded({
      artKey,
      colorSpace: settings.colorSpace,
      format: settings.format === "jpg" ? "jpg" : "png",
      getSvg: async () => (await this.getArtwork(job.source, transparent)).svg,
      height: Math.max(1, Math.round(job.height)),
      keepRawKeys: retention?.rawKeys,
      quality: settings.quality,
      rawKey,
      resampling: settings.resampling,
      width: Math.max(1, Math.round(job.width)),
    });
    const dpi = Number(settings.dpi);
    const tagged =
      settings.format === "jpg"
        ? addJpegMetadata(raw.bytes, { colorSpace: settings.colorSpace, dpi })
        : addPngMetadata(raw.bytes, dpi, settings.colorSpace);
    return new Blob([tagged], { type: raw.mimeType });
  }
}

export const createExportSession = (
  editor: Editor,
  capabilities?: ExportRasterCapabilities
) => new ExportSession(editor, capabilities);
