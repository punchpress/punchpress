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
 * Optional AI services the app or an embed provides. Each hook is absent
 * when the host cannot serve it, and the UI hides what it cannot run.
 */
export type PixelSelectionHost = {
  /** Resolves a PNG sized to the plane or to `rect`. */
  editSelection?: (request: PixelSelectionEditRequest) => Promise<Blob>;
};
