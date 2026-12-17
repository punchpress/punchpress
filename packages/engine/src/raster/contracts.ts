export type RasterPoint = {
  x: number;
  y: number;
};

export type RasterBrushTip =
  | { kind: "round" }
  | { kind: "sampled"; sampleId: string };

export type RasterStrokeSettings = {
  angle: number;
  angleJitter: number;
  color: string;
  flow: number;
  hardness: number;
  opacity: number;
  roundness: number;
  scatter: number;
  seed: number;
  size: number;
  sizeJitter: number;
  smoothing: number;
  spacing: number;
  tip: RasterBrushTip;
};

export type RasterDab = {
  angle: number;
  center: RasterPoint;
  color: string;
  flow: number;
  hardness: number;
  opacity: number;
  roundness: number;
  size: number;
  startsRun?: boolean;
  tip: RasterBrushTip;
};

export type RasterOperation = "erase" | "paint";

export type RasterRect = {
  height: number;
  width: number;
  x: number;
  y: number;
};

export type RasterPixelSize = {
  height: number;
  width: number;
};

export type RasterTarget = {
  alphaLocked?: boolean;
  bounds: RasterRect;
  id: string;
  pixelSize: RasterPixelSize;
  writableBounds?: RasterRect;
  writablePolygon?: readonly RasterPoint[];
};

export type RasterStrokeSelection = {
  readonly mask: RasterPlaneMask;
  readonly planeToSurface: Readonly<RasterMatrix>;
};

export type RasterStrokeContext = {
  readonly operation: RasterOperation;
  readonly selection?: RasterStrokeSelection;
  readonly settings: Readonly<Omit<RasterStrokeSettings, "tip">> & {
    readonly tip: Readonly<RasterBrushTip>;
  };
  readonly target: Readonly<Omit<RasterTarget, "bounds" | "pixelSize">> & {
    readonly bounds: Readonly<RasterRect>;
    readonly pixelSize: Readonly<RasterPixelSize>;
    readonly writableBounds?: Readonly<RasterRect>;
    readonly writablePolygon?: readonly Readonly<RasterPoint>[];
  };
};

export type RasterDirtyRegion = RasterRect;
export type RasterPresentationListener = (dirty?: RasterDirtyRegion) => void;

export type RasterCommit = {
  dirtyRegion: RasterDirtyRegion | null;
  patch?: RasterHistoryPatch;
  targetId: string;
};

export type RasterHistoryPatch = {
  redo: () => void;
  undo: () => void;
};

export type RasterSurfaceSession = {
  applyDabs: (dabs: readonly RasterDab[]) => void;
  cancel: () => void;
  commit: () => RasterCommit;
};

export type RasterSurface = {
  beginStroke: (context: Readonly<RasterStrokeContext>) => RasterSurfaceSession;
};

export interface RasterNodeSnapshot {
  bounds: RasterRect;
  pixelHeight: number;
  pixelWidth: number;
  src: string;
}

export type RasterSurfaceResolver = RasterPlanePixelAccess & {
  onLayerError?: (message: string) => void;
  renderLayers?: (input: {
    svg: string;
    rect: RasterRect;
    matrix?: RasterMatrix;
    mask?: RasterPlaneMask;
    alpha?: boolean;
  }) => Promise<{ src: string; data?: Uint8ClampedArray }>;
  copyMerged?: (src: Promise<string>) => Promise<void>;
  hasOriginalPixels?: (id: string, src: string) => boolean;
  adoptSnapshot?: (
    targetId: string,
    snapshot: { bounds: RasterRect; src: string }
  ) => void;
  createBlankSurface?: (input: {
    bounds: RasterRect;
    height: number;
    id: string;
    sourceBounds: RasterRect;
    src: string;
    width: number;
  }) => RasterSurface | null;
  extendSurface?: (request: {
    bounds: RasterRect;
    pixelSize: RasterPixelSize;
    sourceBounds: RasterRect;
    targetId: string;
  }) => RasterHistoryPatch | null;
  getSurfaceGeometry?: (
    targetId: string,
    sourceBounds: Readonly<RasterRect>
  ) => { bounds: RasterRect; pixelSize: RasterPixelSize } | null;
  releaseSurface?: (targetId: string) => void;
  resetSurfaces?: () => void;
  copySurface?: (sourceId: string, targetId: string) => boolean;
  snapshotSurface?: (
    targetId: string,
    sourceBounds: Readonly<RasterRect>
  ) => RasterNodeSnapshot | null;
  snapshotSurfaceAsync?: (
    targetId: string,
    region: RasterRect,
    sourceBounds?: RasterRect,
    purpose?: "document" | "checkpoint"
  ) => Promise<
    | (RasterPixelSize & {
        bounds?: RasterRect;
        pixelHeight: number;
        pixelWidth: number;
        src: string;
      })
    | null
  >;
  retainTargets?: (targetIds: readonly string[]) => void;
  resampleSurface?: (request: {
    bounds: RasterRect;
    pixelSize: RasterPixelSize;
    sourceBounds: RasterRect;
    targetId: string;
  }) => Promise<RasterHistoryPatch | null>;
  resolveSurface: (target: Readonly<RasterTarget>) => RasterSurface | null;
  previewSurfacePixels?: (
    id: string,
    data: Uint8ClampedArray | null,
    extension?: {
      bounds: RasterRect;
      sourceBounds: RasterRect;
      pixelSize: RasterPixelSize;
    }
  ) => void;
  readSurfacePixels?: (
    targetId: string
  ) => { data: Uint8ClampedArray; height: number; width: number } | null;
  writeSurfacePixels?: (
    targetId: string,
    data: Uint8ClampedArray,
    destination?: { matrix: RasterMatrix; rect: RasterRect }
  ) => RasterHistoryPatch | null;
};

export type RasterMatrix = {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
};

export type RasterPlaneMask = {
  readonly data: Uint8ClampedArray;
  readonly planeHeight: number;
  readonly planeWidth: number;
  readonly rect: Readonly<RasterRect>;
};

export type RasterPlaneLayer = {
  bounds: RasterRect;
  opacity: number;
  planeToSurface: RasterMatrix;
  targetId: string;
  visibleBounds: RasterRect;
};

export type RasterPlanePixels = {
  data: Uint8ClampedArray;
  height: number;
  width: number;
};

export type RasterPlaneMaskOperation =
  | "clear"
  | { fill: string; opacity: number; preserveTransparency?: boolean };

export type RasterPlanePixelAccess = {
  applyPlaneMask?: (
    request: RasterPlaneLayer & {
      mask: RasterPlaneMask;
      operation: RasterPlaneMaskOperation;
    }
  ) => RasterHistoryPatch | null;
  decodePng?: (src: Blob | string) => Promise<RasterPlanePixels | null>;
  encodeMaskPng?: (mask: RasterPlaneMask) => Promise<Blob>;
  encodePng?: (pixels: RasterPlanePixels) => Promise<Blob>;
  extractPlanePixels?: (
    request: RasterPlaneLayer & { mask: RasterPlaneMask }
  ) => Promise<{ rect: RasterRect; src: string } | null>;
  readPlanePixels?: (request: {
    layers: readonly RasterPlaneLayer[];
    plane: RasterPixelSize;
    rect: RasterRect;
  }) => RasterPlanePixels | null;
};
