import type { AppearanceDocument } from "./appearance-schema";
import type { LayerMaskDocument } from "./mask-schema";
import type { NodeDocument } from "./schema";

export type PunchSvgNodeAttributes = Record<string, string>;

export interface SerializeNodeAttributesOptions {
  fontFile?: string | null;
  maskHref?: string | null;
  offsetX?: number;
  offsetY?: number;
  selectionChannels?: ReadonlyArray<{ id: string; name: string; src: string }>;
}

export interface HydrateNodeAttributesOptions {
  imageHref?: string | null;
  maskHref?: string | null;
  offsetX?: number;
  offsetY?: number;
  parentId: string;
}

export interface HydratedPunchNodeResult {
  fontFile: string | null;
  node: NodeDocument;
  renderHash: string | null;
  sourceHash: string | null;
  sourceHashMatches: boolean;
}

const FNV_OFFSET_HI = 0xcbf2_9ce4;
const FNV_OFFSET_LO = 0x8422_2325;
const FNV_PRIME_LO = 0x01b3;

export const DEFAULT_APPEARANCE: AppearanceDocument = {
  fills: [
    {
      enabled: true,
      id: "fill-default",
      opacity: 1,
      paint: { color: "#000000", kind: "solid" },
    },
  ],
  strokes: [],
};

export const computePunchHash = (value: string): string => {
  let hi = FNV_OFFSET_HI;
  let lo = FNV_OFFSET_LO;

  for (let index = 0; index < value.length; index += 1) {
    lo = (lo ^ value.charCodeAt(index)) >>> 0;
    const lo0 = lo & 0xff_ff;
    const lo1 = lo >>> 16;
    const a0 = lo0 * FNV_PRIME_LO;
    const a1 = lo1 * FNV_PRIME_LO + (a0 >>> 16);
    hi = (Math.imul(hi, FNV_PRIME_LO) + ((lo << 8) >>> 0) + (a1 >>> 16)) >>> 0;
    lo = (((a1 & 0xff_ff) << 16) | (a0 & 0xff_ff)) >>> 0;
  }

  return (
    (hi >>> 0).toString(16).padStart(8, "0") +
    (lo >>> 0).toString(16).padStart(8, "0")
  );
};

const sortKeysIfNeeded = (keys: string[]) => {
  for (let index = 1; index < keys.length; index += 1) {
    if (keys[index - 1] > keys[index]) {
      keys.sort();
      return;
    }
  }
};

export const computeNodeSourceHash = (
  attrs: Readonly<Record<string, string>>
): string => {
  const keys: string[] = [];

  for (const key in attrs) {
    if (
      key.startsWith("punch:") &&
      key !== "punch:source-hash" &&
      key !== "punch:render-hash" &&
      key !== "punch:role"
    ) {
      keys.push(key);
    }
  }

  sortKeysIfNeeded(keys);

  const parts: string[] = [];
  for (const key of keys) {
    parts.push(`[${JSON.stringify(key)},${JSON.stringify(attrs[key])}]`);
  }

  return computePunchHash(`[${parts.join(",")}]`);
};

export const formatNum = (value: number | undefined): string => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "0";
  }

  if (Object.is(value, -0) || value === 0) {
    return "0";
  }

  return String(Number(value.toFixed(6)));
};

export const isLeafPositionedType = (type: NodeDocument["type"]) => {
  return (
    type === "text" || type === "shape" || type === "path" || type === "image"
  );
};

export const shiftPlacement = (
  placement: LayerMaskDocument["placement"],
  dx: number,
  dy: number
): LayerMaskDocument["placement"] => {
  if (!placement || (dx === 0 && dy === 0)) {
    return placement;
  }

  return [
    placement[0] ?? 1,
    placement[1] ?? 0,
    placement[2] ?? 0,
    placement[3] ?? 1,
    (placement[4] ?? 0) + dx,
    (placement[5] ?? 0) + dy,
  ];
};

export const stableJsonStringify = (value: unknown): string => {
  if (value === null) {
    return "null";
  }

  const valueType = typeof value;

  if (valueType === "number") {
    return Number.isFinite(value) ? String(value) : "null";
  }

  if (valueType === "boolean") {
    return value ? "true" : "false";
  }

  if (valueType !== "object") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return "[]";
    }

    const parts = new Array<string>(value.length);
    for (let index = 0; index < value.length; index += 1) {
      parts[index] = stableJsonStringify(value[index]);
    }
    return `[${parts.join(",")}]`;
  }

  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);

  if (keys.length === 0) {
    return "{}";
  }

  sortKeysIfNeeded(keys);

  const parts: string[] = [];
  for (const key of keys) {
    const entryValue = record[key];
    if (entryValue !== undefined) {
      parts.push(`${JSON.stringify(key)}:${stableJsonStringify(entryValue)}`);
    }
  }

  return `{${parts.join(",")}}`;
};

export const parseNumber = (
  value: string | undefined,
  fallback: number
): number => {
  if (value === undefined || value === "") {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const parseOptionalNumber = (
  value: string | undefined
): number | undefined => {
  if (value === undefined || value === "") {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

export const parseBoolean = (
  value: string | undefined,
  fallback: boolean
): boolean => {
  if (value === undefined) {
    return fallback;
  }

  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  return fallback;
};

export const parseJson = <T>(value: string | undefined): T | undefined => {
  if (!value) {
    return undefined;
  }

  return JSON.parse(value) as T;
};
