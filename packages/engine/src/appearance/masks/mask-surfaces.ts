import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type { RasterRect } from "../../raster/contracts";
import { createMaskPlane, type MaskPlane, resampleGrid } from "./mask-plane";
import { decodePngDataUrl, encodeMaskPng, getAlphaChannel } from "./mask-png";

interface MaskFields {
  bounds: RasterRect;
  outside?: 0 | 255;
  src?: string;
}

interface PlaneEntry {
  bounds: RasterRect;
  plane: MaskPlane;
  src: string | undefined;
}

// Mask states that undo or redo can still reach: which nodes have a mask at
// which bounds, and every mask PNG those states may resolve to.
export interface ReachableMasks {
  bounds: Map<string, RasterRect[]>;
  sources: Set<string>;
}

// Collects the mask states that `records` (the document and every record
// undo or redo can restore) describe.
export const getReachableMasks = (records: Iterable<any>): ReachableMasks => {
  const bounds = new Map<string, RasterRect[]>();
  const sources = new Set<string>();

  for (const record of records) {
    if (record?.typeName === "asset" && typeof record.props?.src === "string") {
      sources.add(record.props.src);
    } else if (record?.typeName === "node" && record.mask) {
      bounds.set(record.id, [
        ...(bounds.get(record.id) ?? []),
        record.mask.bounds,
      ]);
    }
  }

  return { bounds, sources };
};

// The node with its layer mask's live pixels encoded into `src`, for saves
// and for copies that leave the node's resident plane behind.
export const withOutputMask = <TNode extends NodeDocument>(
  editor: Editor,
  node: TNode
): TNode =>
  "mask" in node && node.mask
    ? { ...node, mask: editor.maskSurfaces.getOutputMask(node.id, node.mask) }
    : node;

// `rect` bounds the changed pixels in plane coordinates (0, 0 at the plane's
// top left); absent when the whole plane may have changed.
export type MaskPixelsListener = (nodeId: string, rect?: RasterRect) => void;

// Resident layer-mask pixels, one byte per mask unit. Like raster layers,
// strokes edit these in place as history effects and PNG encoding waits for
// save or export.
//
// Each node keeps one plane per mask state it has been in, matched by the
// record's `src` and `bounds`. Commands that change pixels write a new
// `src`, so undoing them finds the old plane again; rebases that only move a
// mask share the pixel buffer under the new bounds. `retain` drops the
// planes no reachable state refers to.
export class MaskSurfaces {
  private readonly planes = new Map<string, PlaneEntry[]>();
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

    const cached = this.find(nodeId, mask);

    if (cached) {
      return cached.plane;
    }

    const outside = mask.outside ?? 255;
    const plane = mask.src
      ? decodeMaskPlane(mask.src, mask.bounds, outside)
      : createMaskPlane(mask.bounds, outside);

    if (plane) {
      this.put(nodeId, mask, plane);
    }

    return plane;
  }

  // Makes `plane` the pixels for `mask`. Earlier states keep their planes,
  // so undo needs no effect to find them.
  install(nodeId: string, mask: MaskFields, plane: MaskPlane) {
    this.put(nodeId, mask, plane);
    this.notify(nodeId);
  }

  private put(nodeId: string, mask: MaskFields, plane: MaskPlane) {
    const entry = { bounds: { ...mask.bounds }, plane, src: mask.src };
    const entries = this.planes.get(nodeId) ?? [];
    const index = entries.findIndex((current) => matches(current, mask));

    if (index === -1) {
      entries.push(entry);
    } else {
      entries[index] = entry;
    }

    this.planes.set(nodeId, entries);
  }

  // Gives a duplicate its own copy of the source's edited pixels; unedited
  // ones it decodes from the shared `src` when first read.
  copy(
    sourceId: string,
    sourceMask: MaskFields,
    targetId: string,
    targetMask: MaskFields
  ) {
    const plane = this.find(sourceId, sourceMask)?.plane;
    const edits = plane ? this.getEditCount(plane) : 0;

    if (!(plane && edits > 0)) {
      return;
    }

    const copy = { bounds: { ...plane.bounds }, data: plane.data.slice() };

    this.edits.set(copy.data, edits);
    this.install(targetId, targetMask, copy);
  }

  // Drops planes for mask states nothing can return to.
  retain(getReachable: () => ReachableMasks) {
    if (this.planes.size === 0) {
      return;
    }

    const reachable = getReachable();

    for (const [nodeId, entries] of this.planes) {
      const bounds = reachable.bounds.get(nodeId) ?? [];
      const kept = entries.filter(
        (entry) =>
          bounds.some((rect) => isSameRect(rect, entry.bounds)) &&
          (entry.src === undefined || reachable.sources.has(entry.src))
      );

      if (kept.length === 0) {
        this.planes.delete(nodeId);
      } else if (kept.length < entries.length) {
        this.planes.set(nodeId, kept);
      }
    }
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

  // A cancelled stroke put back the pixels it found at `editCount` edits.
  markRestored(nodeId: string, plane: MaskPlane, editCount: number) {
    this.edits.set(plane.data, editCount);
    this.notify(nodeId);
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

  private find(nodeId: string, mask: MaskFields) {
    return this.planes.get(nodeId)?.find((entry) => matches(entry, mask));
  }
}

// Same instance in the common case, so the string compare is a pointer check.
const matches = (entry: PlaneEntry, mask: MaskFields) =>
  entry.src === mask.src && isSameRect(entry.bounds, mask.bounds);

const isSameRect = (first: RasterRect, second: RasterRect) =>
  first.x === second.x &&
  first.y === second.y &&
  first.width === second.width &&
  first.height === second.height;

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
