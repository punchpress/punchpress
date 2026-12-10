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
  bounds: RasterRect;
  id: string;
  pixelSize: RasterPixelSize;
  writableBounds?: RasterRect;
  writablePolygon?: readonly RasterPoint[];
};

/**
 * The active Pixel Selection as a stroke sees it: paint lands only where
 * the mask covers, weighted by coverage. `planeToSurface` maps plane px to
 * the target's surface units.
 */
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

export type RasterSurfaceResolver = RasterPlanePixelAccess & {
  getSurfaceGeometry?: (
    targetId: string,
    sourceBounds: Readonly<RasterRect>
  ) => { bounds: RasterRect; pixelSize: RasterPixelSize } | null;
  resetSurfaces?: () => void;
  snapshotSurface?: (
    targetId: string,
    sourceBounds?: Readonly<RasterRect>
  ) => (RasterRect & { src: string }) | null;
  retainTargets?: (targetIds: readonly string[]) => void;
  resampleSurface?: (request: {
    bounds: RasterRect;
    pixelSize: RasterPixelSize;
    sourceBounds: RasterRect;
    targetId: string;
  }) => Promise<RasterHistoryPatch | null>;
  resolveSurface: (target: Readonly<RasterTarget>) => RasterSurface | null;
};

/** 2D affine matrix in canvas `setTransform(a, b, c, d, e, f)` order. */
export type RasterMatrix = {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
};

/** 8-bit coverage over `rect` of a plane; see `pixel-selection/mask.ts`. */
export type RasterPlaneMask = {
  readonly data: Uint8ClampedArray;
  readonly planeHeight: number;
  readonly planeWidth: number;
  readonly rect: Readonly<RasterRect>;
};

/**
 * One resident Raster as seen from a Selection Plane. `planeToSurface` maps
 * plane px to the surface-local units of `RasterTarget.bounds`.
 */
export type RasterPlaneLayer = {
  opacity: number;
  planeToSurface: RasterMatrix;
  targetId: string;
};

export type RasterPlanePixels = {
  data: Uint8ClampedArray;
  height: number;
  width: number;
};

export type RasterPlaneMaskOperation =
  | "clear"
  | { fill: string; opacity: number; preserveTransparency?: boolean };

/**
 * Masked pixel access in plane space. Every method returns null when a
 * target is not resident; callers ready targets with `preparePlaneLayer`.
 */
export type RasterPlanePixelAccess = {
  applyPlaneMask?: (request: {
    mask: RasterPlaneMask;
    operation: RasterPlaneMaskOperation;
    planeToSurface: RasterMatrix;
    targetId: string;
  }) => RasterHistoryPatch | null;
  /** RGBA pixels of a PNG (Blob or data URL); null when it cannot decode. */
  decodePng?: (src: Blob | string) => Promise<RasterPlanePixels | null>;
  encodeMaskPng?: (mask: RasterPlaneMask) => Promise<Blob>;
  encodePng?: (pixels: RasterPlanePixels) => Promise<Blob>;
  extractPlanePixels?: (request: {
    mask: RasterPlaneMask;
    planeToSurface: RasterMatrix;
    targetId: string;
  }) => Promise<{ rect: RasterRect; src: string } | null>;
  readPlanePixels?: (request: {
    layers: readonly RasterPlaneLayer[];
    plane: RasterPixelSize;
    rect: RasterRect;
  }) => RasterPlanePixels | null;
  /** Encodes RGBA pixels (as `readPlanePixels` returns them) to a PNG. */
  encodePlanePng?: (pixels: RasterPlanePixels) => Promise<Blob>;
  /** Decodes an image (a mask PNG) to RGBA pixels at its own size. */
  decodePlanePng?: (image: Blob) => Promise<RasterPlanePixels>;
};
