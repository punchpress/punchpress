import type { RasterRect } from "../raster/contracts";

export type PixelSelectionEditRequest = {
  image: Blob;
  mask: Blob;
  planeId: string;
  prompt: string;
  rect: RasterRect;
  signal?: AbortSignal;
};

/**
 * Optional host services for Pixel Selection, passed as
 * `new Editor({ pixelSelectionHost })`. Without them the engine falls back
 * to its own headless approximations, and the UI hides what cannot run.
 */
export type PixelSelectionHost = {
  /** Generative Fill: resolves a PNG sized to the plane or to `rect`. */
  editSelection?: (request: PixelSelectionEditRequest) => Promise<Blob>;
  /** Returns a mask PNG of the subject in `image` (white = subject). */
  selectSubject?: (request: {
    height: number;
    image: Blob;
    signal?: AbortSignal;
    width: number;
  }) => Promise<Blob>;
};
