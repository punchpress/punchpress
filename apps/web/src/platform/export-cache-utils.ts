import type { ExportJob, ExportSettings, ExportSource } from "./export-plan";

export const releaseCanvas = (canvas: HTMLCanvasElement) => {
  canvas.width = 0;
  canvas.height = 0;
};

export const touchMap = <K, V>(map: Map<K, V>, key: K, value: V) => {
  map.delete(key);
  map.set(key, value);
};

export const evictByCount = <K, V>(
  map: Map<K, V>,
  maxCount: number,
  onEvict: (value: V) => void
) => {
  while (map.size > maxCount) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    const oldestValue = map.get(oldestKey);
    map.delete(oldestKey);
    if (oldestValue !== undefined) {
      onEvict(oldestValue);
    }
  }
};

export const evictByBytes = <K, V>(
  map: Map<K, V>,
  maxBytes: number,
  sizeOf: (value: V) => number,
  keepKeys?: ReadonlySet<K>
) => {
  let total = 0;
  for (const value of map.values()) {
    total += sizeOf(value);
  }
  if (total <= maxBytes) {
    return;
  }
  for (const [key, value] of map) {
    if (total <= maxBytes) {
      break;
    }
    if (keepKeys?.has(key)) {
      continue;
    }
    map.delete(key);
    total -= sizeOf(value);
  }
};

export const createCanvasContext = (
  width: number,
  height: number,
  colorSpace: PredefinedColorSpace
) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { colorSpace });

  if (!context) {
    releaseCanvas(canvas);
    throw new Error("Could not create an image canvas.");
  }
  if (
    colorSpace === "display-p3" &&
    context.getContextAttributes?.().colorSpace !== colorSpace
  ) {
    releaseCanvas(canvas);
    throw new Error("This browser does not support Display P3 export.");
  }

  return context;
};

export const encodeCanvasBlob = (
  canvas: HTMLCanvasElement,
  mimeType: "image/jpeg" | "image/png",
  quality: number
) =>
  new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob?.type === mimeType) {
          resolve(blob);
          return;
        }
        reject(
          new Error(`Could not encode ${canvas.width}×${canvas.height} pixels.`)
        );
      },
      mimeType,
      quality
    );
  });

export interface ExportRasterCapabilities {
  createCanvas: (
    width: number,
    height: number,
    colorSpace: PredefinedColorSpace
  ) => CanvasRenderingContext2D;
  decodeSvg: (svg: string) => Promise<{ image: HTMLImageElement; url: string }>;
  encodeCanvas: (
    canvas: HTMLCanvasElement,
    mimeType: "image/jpeg" | "image/png",
    quality: number
  ) => Promise<Blob>;
  revokeUrl: (url: string) => void;
}

export const defaultExportRasterCapabilities: ExportRasterCapabilities = {
  createCanvas: createCanvasContext,
  decodeSvg: async (svg) => {
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return { image, url };
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
  },
  encodeCanvas: encodeCanvasBlob,
  revokeUrl: (url) => URL.revokeObjectURL(url),
};

export const getArtworkKey = (source: ExportSource, transparent: boolean) =>
  `${source.ids.join("\0")}|${transparent ? 1 : 0}`;

export const getRawJobKey = (
  job: ExportJob,
  settings: ExportSettings,
  transparent: boolean
) => {
  const artKey = getArtworkKey(job.source, transparent);
  if (settings.format === "svg") {
    return `${artKey}|svg`;
  }
  const width = Math.max(1, Math.round(job.width));
  const height = Math.max(1, Math.round(job.height));
  const quality = settings.format === "jpg" ? settings.quality : "";
  return `${artKey}|${settings.format}|${width}x${height}|${settings.resampling}|${settings.colorSpace}|${quality}`;
};

export const getJobBlobKey = (
  job: ExportJob,
  settings: ExportSettings,
  transparent: boolean
) => {
  const rawKey = getRawJobKey(job, settings, transparent);
  return settings.format === "svg" ? rawKey : `${rawKey}|dpi=${settings.dpi}`;
};
