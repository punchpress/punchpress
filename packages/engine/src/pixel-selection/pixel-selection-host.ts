/**
 * Optional host services for Pixel Selection, passed as
 * `new Editor({ pixelSelectionHost })`. Without them the engine falls back
 * to its own headless approximations.
 */
export type PixelSelectionHost = {
  /** Returns a mask PNG of the subject in `image` (white = subject). */
  selectSubject?: (request: {
    height: number;
    image: Blob;
    signal?: AbortSignal;
    width: number;
  }) => Promise<Blob>;
};
