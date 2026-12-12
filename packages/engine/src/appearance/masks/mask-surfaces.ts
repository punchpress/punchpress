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

export interface ReachableMasks {
  bounds: Map<string, RasterRect[]>;
  sources: Set<string>;
}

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

export const withOutputMask = <TNode extends NodeDocument>(
  editor: Editor,
  node: TNode
): TNode =>
  "mask" in node && node.mask
    ? { ...node, mask: editor.maskSurfaces.getOutputMask(node.id, node.mask) }
    : node;

export type MaskPixelsListener = (nodeId: string, rect?: RasterRect) => void;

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

  getEditCount(plane: MaskPlane) {
    return this.edits.get(plane.data) ?? 0;
  }

  markEdited(nodeId: string, plane: MaskPlane, rect?: RasterRect) {
    this.edits.set(plane.data, this.getEditCount(plane) + 1);
    this.notify(nodeId, rect);
  }

  markRestored(nodeId: string, plane: MaskPlane, editCount: number) {
    this.edits.set(plane.data, editCount);
    this.notify(nodeId);
  }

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
