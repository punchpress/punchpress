import { z } from "zod";
import {
  vectorContourSchema,
  vectorFillRuleSchema,
} from "./vector-contour-schema";

export const MAX_MASK_FEATHER = 250;

const finiteNumber = z.number().refine(Number.isFinite, {
  message: "Expected a finite number.",
});
const unitNumber = finiteNumber.refine((value) => value >= 0 && value <= 1, {
  message: "Expected a number between 0 and 1.",
});

// [a, b, c, d, e, f] as in SVG `matrix()`.
const maskMatrixSchema = z.tuple([
  finiteNumber,
  finiteNumber,
  finiteNumber,
  finiteNumber,
  finiteNumber,
  finiteNumber,
]);

// Shared by both mask kinds. `placement` is the mask's parent-space matrix,
// captured on unlink; a linked mask has none and moves with its layer.
// Feather is a blur radius in mask-space pixels (σ = feather / 2).
const maskSettingsFields = {
  density: unitNumber,
  enabled: z.boolean(),
  feather: finiteNumber.refine(
    (value) => value >= 0 && value <= MAX_MASK_FEATHER,
    { message: `Expected a feather between 0 and ${MAX_MASK_FEATHER}.` }
  ),
  linked: z.boolean(),
  placement: maskMatrixSchema.nullable(),
};

const maskBoundsSchema = z
  .object({
    height: z.number().int().nonnegative(),
    width: z.number().int().nonnegative(),
    x: z.number().int(),
    y: z.number().int(),
  })
  .strict();

// A pixel mask: an alpha-coded PNG (mask value = pixel alpha, RGB ignored)
// covering `bounds` in mask space, and `outside` everywhere else. A null
// asset means nothing has been painted yet (Reveal All / Hide All). Engine
// nodes carry the asset's resolved `src`; records never do.
export const layerMaskSchema = z
  .object({
    ...maskSettingsFields,
    assetId: z.string().min(1).nullable(),
    bounds: maskBoundsSchema,
    outside: z.union([z.literal(0), z.literal(255)]),
    src: z.string().min(1).optional(),
  })
  .strict();

const layerMaskRecordSchema = layerMaskSchema
  .omit({ src: true })
  .extend({ assetId: z.string().startsWith("asset:").nullable() });

// A path mask in mask space: the filled area shows the layer (or hides it
// when inverted). No contours and no invert hides everything.
export const vectorMaskSchema = z
  .object({
    ...maskSettingsFields,
    contours: z.array(vectorContourSchema),
    fillRule: vectorFillRuleSchema,
    invert: z.boolean(),
  })
  .strict();

// Optional on every maskable node kind (image, text, shape, vector, group,
// path): absent means no mask and not clipped. `clipped` clips the layer to
// the nearest unclipped sibling below it.
export const maskFields = {
  clipped: z.boolean().optional(),
  mask: layerMaskSchema.nullable().optional(),
  vectorMask: vectorMaskSchema.nullable().optional(),
};

export const maskRecordFields = {
  mask: layerMaskRecordSchema.nullable().optional(),
};

interface MaskableNode {
  clipped?: boolean;
  id: string;
  mask?: {
    assetId?: string | null;
    linked: boolean;
    placement?: unknown;
  } | null;
  parentId: string;
  type: string;
  vectorMask?: { linked: boolean; placement?: unknown } | null;
}

// Assets a node draws from: an image's pixels and its layer mask's pixels.
export const getNodeAssetIds = (node: {
  assetId?: unknown;
  mask?: { assetId?: string | null } | null;
  type: string;
}) => {
  const ids: string[] = [];

  if (node.type === "image" && typeof node.assetId === "string") {
    ids.push(node.assetId);
  }

  if (node.mask?.assetId) {
    ids.push(node.mask.assetId);
  }

  return ids;
};

// Graph rules for masks: a path inside a vector is drawn by the vector, so
// it takes no mask and no clipping; a mask's pixels must exist; a linked
// mask has no placement and an unlinked one has one.
export const addMaskIssues = (
  nodes: readonly MaskableNode[],
  hasAsset: (assetId: string) => boolean,
  context: z.RefinementCtx
) => {
  const vectorIds = new Set(
    nodes.filter((node) => node.type === "vector").map((node) => node.id)
  );

  for (const [index, node] of nodes.entries()) {
    if (
      vectorIds.has(node.parentId) &&
      (node.mask || node.vectorMask || node.clipped)
    ) {
      addIssue(
        context,
        index,
        "mask",
        `Paths inside a vector have no masks: ${node.id}`
      );
    }

    if (node.mask?.assetId && !hasAsset(node.mask.assetId)) {
      addIssue(
        context,
        index,
        "mask",
        `Unknown mask asset id: ${node.mask.assetId}`
      );
    }

    for (const key of ["mask", "vectorMask"] as const) {
      const mask = node[key];

      if (mask && mask.linked !== (mask.placement === null)) {
        addIssue(
          context,
          index,
          key,
          "A linked mask has no placement; an unlinked mask needs one."
        );
      }
    }
  }
};

const addIssue = (
  context: z.RefinementCtx,
  index: number,
  field: string,
  message: string
) => {
  context.addIssue({
    code: z.ZodIssueCode.custom,
    message,
    path: ["nodes", index, field],
  });
};

export type LayerMaskDocument = z.infer<typeof layerMaskSchema>;
export type VectorMaskDocument = z.infer<typeof vectorMaskSchema>;
