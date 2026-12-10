import type { HistoryEffect } from "../history/history-manager";
import type { RasterRect } from "../raster/contracts";
import { createMaskPlane, type MaskPlane, resampleGrid } from "./mask-plane";
import { decodePngDataUrl, encodeMaskPng, getAlphaChannel } from "./mask-png";

interface MaskFields {
  bounds: RasterRect;
  outside: 0 | 255;
  src?: string;
}

// `rect` bounds the changed pixels in plane coordinates (0, 0 at the plane's
// top left); absent when the whole plane may have changed.
export type MaskPixelsListener = (nodeId: string, rect?: RasterRect) => void;

// Resident layer-mask pixels, one byte per mask unit. Like raster layers,
// strokes edit these in place as history effects and PNG encoding waits for
// save or export.
//
// Each node keeps one plane per mask state it has been in, keyed by the
// record's `src` and `bounds`. Commands that change pixels write a new
// `src`, so undoing them finds the old plane again; rebases that only move a
// mask share the pixel buffer under the new bounds.
export class MaskSurfaces {
  private readonly planes = new Map<string, Map<string, MaskPlane>>();
  private readonly edits = new WeakMap<Uint8ClampedArray, number>();
  private readonly encoded = new WeakMap<
    Uint8ClampedArray,
    { edit: number; src: string }
  >();
  private readonly pendingRestores = new Map<
    Uint8ClampedArray,
    (copy: Uint8ClampedArray) => void
  >();
  private readonly listeners = new Set<MaskPixelsListener>();

  // The node's resident plane, decoding the mask's PNG on first use. Null for
  // a mask that has never been painted, or whose pixels are not a data URL.
  get(nodeId: string, mask: MaskFields | null | undefined): MaskPlane | null {
    if (!mask || mask.bounds.width === 0 || mask.bounds.height === 0) {
      return null;
    }

    const key = getKey(mask);
    const cached = this.planes.get(nodeId)?.get(key);

    if (cached) {
      return cached;
    }

    const plane = mask.src
      ? decodeMaskPlane(mask.src, mask.bounds, mask.outside)
      : createMaskPlane(mask.bounds, mask.outside);

    if (plane) {
      this.setPlane(nodeId, key, plane);
    }

    return plane;
  }

  // Makes `plane` the pixels for `mask`; the returned effect restores what
  // that state resolved to before.
  install(nodeId: string, mask: MaskFields, plane: MaskPlane): HistoryEffect {
    const key = getKey(mask);
    const previous = this.planes.get(nodeId)?.get(key) ?? null;
    const apply = (next: MaskPlane | null) => {
      if (next) {
        this.setPlane(nodeId, key, next);
      } else {
        this.planes.get(nodeId)?.delete(key);
      }
      this.notify(nodeId);
    };

    apply(plane);
    return { redo: () => apply(plane), undo: () => apply(previous) };
  }

  // Pixel edits since the plane was decoded or created; zero means the
  // record's `src` (or `outside`) still describes it.
  getEditCount(plane: MaskPlane) {
    return this.edits.get(plane.data) ?? 0;
  }

  markEdited(nodeId: string, plane: MaskPlane, rect?: RasterRect) {
    this.edits.set(plane.data, this.getEditCount(plane) + 1);
    this.notify(nodeId, rect);
  }

  // While a stroke is open, snapshots read the pixels it started from.
  setPendingRestore(
    plane: MaskPlane,
    restore: ((copy: Uint8ClampedArray) => void) | null
  ) {
    if (restore) {
      this.pendingRestores.set(plane.data, restore);
    } else {
      this.pendingRestores.delete(plane.data);
    }
  }

  // The mask as it should be saved: edited pixels encoded into `src`.
  getOutputMask<TMask extends MaskFields>(nodeId: string, mask: TMask): TMask {
    const plane = this.get(nodeId, mask);
    const edit = plane ? this.getEditCount(plane) : 0;

    if (!(plane && edit > 0)) {
      return mask;
    }

    const cached = this.encoded.get(plane.data);
    const restore = this.pendingRestores.get(plane.data);

    if (cached?.edit === edit && !restore) {
      return { ...mask, bounds: { ...plane.bounds }, src: cached.src };
    }

    const data = restore ? Uint8ClampedArray.from(plane.data) : plane.data;
    restore?.(data);
    const src = encodeMaskPng({ bounds: plane.bounds, data });

    if (!restore) {
      this.encoded.set(plane.data, { edit, src });
    }

    return { ...mask, bounds: { ...plane.bounds }, src };
  }

  subscribe(listener: MaskPixelsListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  notify(nodeId: string, rect?: RasterRect) {
    for (const listener of this.listeners) {
      listener(nodeId, rect);
    }
  }

  reset() {
    this.planes.clear();
    this.pendingRestores.clear();
  }

  private setPlane(nodeId: string, key: string, plane: MaskPlane) {
    const byKey = this.planes.get(nodeId) ?? new Map<string, MaskPlane>();

    byKey.set(key, plane);
    this.planes.set(nodeId, byKey);
  }
}

const getKey = ({ bounds, src }: MaskFields) =>
  `${src ?? ""}|${bounds.x},${bounds.y},${bounds.width},${bounds.height}`;

const decodeMaskPlane = (
  src: string,
  bounds: RasterRect,
  outside: number
): MaskPlane | null => {
  const pixels = decodePngDataUrl(src);

  if (!pixels) {
    return null;
  }

  const alpha = getAlphaChannel(pixels);

  return resampleGrid(
    alpha,
    {
      a: bounds.width / alpha.width,
      b: 0,
      c: 0,
      d: bounds.height / alpha.height,
      e: bounds.x,
      f: bounds.y,
    },
    outside
  );
};
