import type { RasterRect } from "../contracts";

export type PixelSelectionEditRequest = {
  image: Blob;
  mask: Blob;
  planeId: string;
  prompt: string;
  rect: RasterRect;
  signal?: AbortSignal;
};

export type PixelSelectionHost = {
  editSelection?: (request: PixelSelectionEditRequest) => Promise<Blob>;
  selectSubject?: (request: {
    height: number;
    image: Blob;
    signal?: AbortSignal;
    width: number;
  }) => Promise<Blob>;
};
