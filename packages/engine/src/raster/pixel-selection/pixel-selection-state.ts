import type { RasterPoint } from "../contracts";
import type { SelectionMask, SelectionMode } from "./mask";
import type { AffineMatrix } from "./plane";

export type PixelSelection = {
  readonly mask: SelectionMask;
  readonly planeId: string;
  readonly revision: number;
};

export type PixelSelectionState = {
  readonly current: PixelSelection | null;
  readonly previous: PixelSelection | null;
  readonly quickMask: boolean;
};

export type PixelSelectionPreview =
  | { kind: "outline"; path: string; planeId: string }
  | { kind: "move"; offset: RasterPoint; planeId: string };

export type PixelSelectionOverlay = {
  antsOffset: RasterPoint;
  antsPath: string | null;
  planeToWorld: AffineMatrix;
  previewPath: string | null;
};

export type PixelSelectionCommitOptions = {
  historyName?: string;
  mode?: SelectionMode;
  planeId?: string;
};

export type PixelSelectionShapeOptions = PixelSelectionCommitOptions & {
  antiAlias?: boolean;
  feather?: number;
};

export const EMPTY_PIXEL_SELECTION_STATE: PixelSelectionState = {
  current: null,
  previous: null,
  quickMask: false,
};
