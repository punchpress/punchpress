import type {
  RasterPresentationListener,
  RasterSurfaceResolver,
} from "@punchpress/engine";
import type { Canvas2dRasterPresentation } from "./canvas2d-raster-display";
import type { Canvas2dRasterSurface } from "./canvas2d-raster-surface";

export interface PendingSurface {
  authoritative: boolean;
  key: string;
  promise: Promise<Canvas2dRasterPresentation>;
}
export interface RasterBox {
  height: number;
  width: number;
  x: number;
  y: number;
}

export interface EnsureCanvas2dRasterSurfaceInput {
  authoritative?: boolean;
  bounds?: RasterBox;
  height: number;
  id: string;
  sourceBounds?: RasterBox;
  src?: string;
  width: number;
}

export interface Canvas2dRasterRuntime extends Omit<
  RasterSurfaceResolver,
  "createBlankSurface"
> {
  cancelResample: (targetId: string) => void;
  createBlankSurface: (input: {
    bounds: RasterBox;
    height: number;
    id: string;
    sourceBounds: RasterBox;
    src?: string;
    width: number;
  }) => Canvas2dRasterSurface | null;
  ensureSurface: (
    input: EnsureCanvas2dRasterSurfaceInput
  ) => Promise<Canvas2dRasterPresentation>;
  getPresentation: (targetId: string) => Canvas2dRasterPresentation | null;
  resetSurfaces: () => void;
  shiftSurfaceBounds: (targetId: string, x: number, y: number) => void;
  snapshotSurfaceAsync: (
    targetId: string,
    region: RasterBox,
    sourceBounds?: RasterBox,
    purpose?: "document" | "checkpoint"
  ) => Promise<{
    bounds?: RasterBox;
    height: number;
    pixelHeight: number;
    pixelWidth: number;
    src: string;
    width: number;
  } | null>;
  subscribe: (listener: () => void) => () => void;
  subscribePresentation: (
    targetId: string,
    listener: RasterPresentationListener
  ) => () => void;
}

export interface CachedSurfaceSnapshot {
  key: string;
  result: {
    bounds?: RasterBox;
    height: number;
    pixelHeight: number;
    pixelWidth: number;
    src: string;
    width: number;
  };
}

export interface PendingSurfaceSnapshot {
  key: string;
  promise: Promise<CachedSurfaceSnapshot["result"]>;
}

export interface SurfaceRecord {
  contentPixels?: RasterBox;
  decodedFromSource?: boolean;
  cachedSnapshot: CachedSurfaceSnapshot | null;
  key: string;
  pendingSnapshot: PendingSurfaceSnapshot | null;
  pixelVersion: number;
  presentation: Canvas2dRasterPresentation;
  source: string;
  surface: Canvas2dRasterSurface;
}

export interface CreateSurfaceRecordInput {
  bounds: RasterBox;
  canvas: HTMLCanvasElement;
  source: string;
  sourceBounds: RasterBox;
  targetId: string;
}
