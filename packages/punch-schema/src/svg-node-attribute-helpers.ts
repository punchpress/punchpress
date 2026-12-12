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

const FNV_OFFSET_BASIS = 0xcbf2_9ce4_8422_2325n;
const FNV_PRIME = 0x0000_0100_0000_01b3n;
const FNV_MASK = 0xffff_ffff_ffff_ffffn;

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
  let hash = FNV_OFFSET_BASIS;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= BigInt(value.charCodeAt(index));
    hash = (hash * FNV_PRIME) & FNV_MASK;
  }

  return hash.toString(16).padStart(16, "0");
};

export const computeNodeSourceHash = (
  attrs: Readonly<Record<string, string>>
): string => {
  const entries = Object.entries(attrs)
    .filter(
      ([key]) =>
        key.startsWith("punch:") &&
        key !== "punch:source-hash" &&
        key !== "punch:render-hash" &&
        key !== "punch:role"
    )
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));

  return computePunchHash(JSON.stringify(entries));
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
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map((item) => stableJsonStringify(item)).join(",")}]`;
  }

  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, entryValue]) => entryValue !== undefined)
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(
      ([key, entryValue]) =>
        `${JSON.stringify(key)}:${stableJsonStringify(entryValue)}`
    );

  return `{${entries.join(",")}}`;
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
