import { z } from "zod";
import { appearanceSchema } from "./appearance-schema";
import { addVectorChildEffectIssues, effectsSchema } from "./effects-schema";
import { LEGACY_DOCUMENT_VERSION, ROOT_PARENT_ID } from "./constants";
import { findParentCycleIds } from "./tree-order";
import {
  VECTOR_STROKE_LINE_CAP_VALUES,
  VECTOR_STROKE_LINE_JOIN_VALUES,
} from "./vector-stroke-style";

const finiteNumber = z.number().refine(Number.isFinite, {
  message: "Expected a finite number.",
});
const positiveFiniteNumber = finiteNumber.refine((value) => value > 0, {
  message: "Expected a positive number.",
});
const opacityNumber = z.number().refine(
  (value) => {
    return Number.isFinite(value) && value >= 0 && value <= 1;
  },
  {
    message: "Expected a number between 0 and 1.",
  }
);

const parentIdSchema = z.string().min(1);
export const imageMimeTypeSchema = z.enum(["image/jpeg", "image/png"]);

const baseNodeSchema = z
  .object({
    id: z.string().min(1),
    opacity: opacityNumber,
    parentId: parentIdSchema,
    visible: z.boolean(),
  })
  .strict();

export const transformSchema = z
  .object({
    x: finiteNumber,
    y: finiteNumber,
    rotation: finiteNumber,
    scaleX: finiteNumber,
    scaleY: finiteNumber,
  })
  .strict();

export const warpSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("none") }).strict(),
  z
    .object({
      kind: z.literal("arch"),
      bend: finiteNumber,
    })
    .strict(),
  z
    .object({
      kind: z.literal("wave"),
      amplitude: finiteNumber,
      cycles: finiteNumber,
    })
    .strict(),
  z
    .object({
      kind: z.literal("slant"),
      rise: finiteNumber,
    })
    .strict(),
  z
    .object({
      kind: z.literal("circle"),
      inverted: z.boolean().default(false),
      pathPosition: finiteNumber.default(0),
      radius: finiteNumber,
      sweepDeg: finiteNumber,
    })
    .strict(),
]);

export const localFontSchema = z
  .object({
    family: z.string().min(1),
    fullName: z.string().min(1),
    postscriptName: z.string().min(1),
    style: z.string().min(1),
  })
  .strict();

// Per-character adjustments in 1/1000 em, indexed by code point. `kerning`
// adds space after the character; `baselineShift` raises it.
const characterStyleSchema = z
  .object({
    baselineShift: finiteNumber.optional(),
    kerning: finiteNumber.optional(),
  })
  .strict();

export const textNodeSchema = baseNodeSchema
  .extend({
    type: z.literal("text"),
    text: z.string(),
    font: localFontSchema,
    transform: transformSchema,
    fontSize: finiteNumber,
    tracking: finiteNumber,
    characterStyles: z.array(characterStyleSchema).optional(),
    appearance: appearanceSchema,
    effects: effectsSchema.optional(),
    warp: warpSchema,
  })
  .strict();

export const groupNodeSchema = baseNodeSchema
  .extend({
    effects: effectsSchema.optional(),
    name: z.string().min(1),
    type: z.literal("group"),
    transform: transformSchema,
  })
  .strict();

export const emptyNodeSchema = baseNodeSchema
  .extend({
    name: z.string().min(1),
    type: z.literal("empty"),
  })
  .strict();

/** A saved Pixel Selection (Photoshop alpha channel): a grayscale PNG. */
const selectionChannelSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    src: z.string().min(1),
  })
  .strict();

export const artboardNodeSchema = baseNodeSchema
  .extend({
    background: z.string().min(1).nullable(),
    height: finiteNumber,
    locked: z.boolean(),
    name: z.string().min(1),
    selectionChannels: z.array(selectionChannelSchema).optional(),
    transform: transformSchema,
    type: z.literal("artboard"),
    width: finiteNumber,
  })
  .strict();

export const shapeKindSchema = z.enum(["polygon", "ellipse", "star"]);

export const shapePointSchema = z
  .object({
    x: finiteNumber,
    y: finiteNumber,
  })
  .strict();

export const shapeNodeSchema = baseNodeSchema
  .extend({
    cornerRadii: z.array(finiteNumber).optional(),
    cornerRadius: finiteNumber.optional(),
    appearance: appearanceSchema,
    effects: effectsSchema.optional(),
    height: finiteNumber,
    points: z.array(shapePointSchema).min(3).optional(),
    shape: shapeKindSchema,
    transform: transformSchema,
    type: z.literal("shape"),
    width: finiteNumber,
  })
  .strict();

export const imageNodeSchema = baseNodeSchema
  .extend({
    assetId: z.string().min(1),
    baseHeight: finiteNumber.optional(),
    baseWidth: finiteNumber.optional(),
    baseX: finiteNumber.optional(),
    baseY: finiteNumber.optional(),
    height: finiteNumber,
    mimeType: imageMimeTypeSchema.optional(),
    name: z.string().min(1),
    pixelHeight: positiveFiniteNumber.optional(),
    pixelWidth: positiveFiniteNumber.optional(),
    selectionChannels: z.array(selectionChannelSchema).optional(),
    src: z.string().min(1).optional(),
    transform: transformSchema,
    type: z.literal("image"),
    width: finiteNumber,
    writableHeight: finiteNumber.optional(),
    writableWidth: finiteNumber.optional(),
    writableX: finiteNumber.optional(),
    writableY: finiteNumber.optional(),
  })
  .strict();

const baseRasterAssetSchema = z
  .object({
    colorSpace: z.literal("srgb"),
    currentMimeType: imageMimeTypeSchema,
    hasAlpha: z.boolean(),
    height: finiteNumber,
    id: z.string().min(1),
    kind: z.literal("raster"),
    name: z.string().min(1),
    originalMimeType: imageMimeTypeSchema,
    preferredExportMimeType: imageMimeTypeSchema,
    width: finiteNumber,
  })
  .strict();

export const singleRasterAssetSchema = baseRasterAssetSchema
  .extend({
    ref: z.string().min(1),
    storage: z.literal("single"),
  })
  .strict();

export const rasterAssetSchema = singleRasterAssetSchema;

export const documentAssetSchema = rasterAssetSchema;

export const vectorHandleSchema = z
  .object({
    x: finiteNumber,
    y: finiteNumber,
  })
  .strict();

export const vectorPointTypeSchema = z.enum(["corner", "smooth"]);

export const vectorSegmentSchema = z
  .object({
    handleIn: vectorHandleSchema,
    handleOut: vectorHandleSchema,
    point: vectorHandleSchema,
    pointType: vectorPointTypeSchema,
  })
  .strict();

export const vectorContourSchema = z
  .object({
    closed: z.boolean(),
    segments: z.array(vectorSegmentSchema).min(1),
  })
  .strict();

export const vectorFillRuleSchema = z.enum(["evenodd", "nonzero"]);
export const vectorPathCompositionSchema = z.enum([
  "independent",
  "compound-fill",
  "unite",
  "subtract",
  "intersect",
  "exclude",
]);
export const vectorStrokeLineCapSchema = z.enum(VECTOR_STROKE_LINE_CAP_VALUES);
export const vectorStrokeLineJoinSchema = z.enum(
  VECTOR_STROKE_LINE_JOIN_VALUES
);

export const vectorNodeSchema = baseNodeSchema
  .extend({
    compoundWrapper: z.boolean().optional(),
    effects: effectsSchema.optional(),
    name: z.string().min(1),
    pathComposition: vectorPathCompositionSchema.optional(),
    transform: transformSchema,
    type: z.literal("vector"),
  })
  .strict();

export const pathNodeSchema = baseNodeSchema
  .extend({
    appearance: appearanceSchema,
    effects: effectsSchema.optional(),
    contours: z.array(vectorContourSchema).min(1),
    fillRule: vectorFillRuleSchema,
    transform: transformSchema,
    type: z.literal("path"),
  })
  .strict();

export const nodeSchema = z.discriminatedUnion("type", [
  textNodeSchema,
  groupNodeSchema,
  emptyNodeSchema,
  artboardNodeSchema,
  shapeNodeSchema,
  imageNodeSchema,
  vectorNodeSchema,
  pathNodeSchema,
]);

export const designDocumentSchema = z
  .object({
    assets: z.record(z.string(), documentAssetSchema).default({}),
    version: z.literal(LEGACY_DOCUMENT_VERSION),
    nodes: z.array(nodeSchema),
  })
  .strict()
  .superRefine((document, context) => {
    addNodeTreeIssues(
      document.nodes,
      (assetId) => Boolean(document.assets[assetId]),
      context
    );
  });

export const addNodeTreeIssues = (
  nodes: readonly NodeDocument[],
  hasAsset: (assetId: string) => boolean,
  context: z.RefinementCtx
) => {
    const seenNodeIds = new Set<string>();
    const nodeIds = new Set(nodes.map((node) => node.id));

    for (const [index, node] of nodes.entries()) {
      if (seenNodeIds.has(node.id)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate node id: ${node.id}`,
          path: ["nodes", index, "id"],
        });
        continue;
      }

      seenNodeIds.add(node.id);

      if (node.parentId === node.id) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Node cannot be its own parent.",
          path: ["nodes", index, "parentId"],
        });
      }

      if (node.parentId !== ROOT_PARENT_ID && !nodeIds.has(node.parentId)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Unknown parent id: ${node.parentId}`,
          path: ["nodes", index, "parentId"],
        });
      }

      if (node.type === "image" && !hasAsset(node.assetId)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Unknown raster asset id: ${node.assetId}`,
          path: ["nodes", index, "assetId"],
        });
      }

      if (node.type === "path" && node.parentId !== ROOT_PARENT_ID) {
        const parentNode = nodes.find(
          (entry) => entry.id === node.parentId
        );

        if (
          !(
            parentNode?.type === "vector" ||
            parentNode?.type === "group" ||
            parentNode?.type === "artboard"
          )
        ) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message:
              "Path nodes may only have artboard parents, group parents, vector parents, or the root.",
            path: ["nodes", index, "parentId"],
          });
        }
      }

      if (node.type === "vector") {
        const childNodes = nodes.filter(
          (entry) => entry.parentId === node.id
        );

        if (childNodes.some((entry) => entry.type !== "path")) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Vector nodes may only contain path children.",
            path: ["nodes", index, "id"],
          });
        }
      }

      if (node.type === "artboard") {
        if (node.parentId !== ROOT_PARENT_ID) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Artboards may only live at the root.",
            path: ["nodes", index, "parentId"],
          });
        }

        const childNodes = nodes.filter(
          (entry) => entry.parentId === node.id
        );

        if (childNodes.some((entry) => entry.type === "artboard")) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Artboards may not contain other artboards.",
            path: ["nodes", index, "id"],
          });
        }
      }
    }

    addParentCycleIssues(nodes, context);
    addVectorChildEffectIssues(nodes, context);
  };

export const addParentCycleIssues = (
  nodes: readonly { id: string; parentId: string }[],
  context: z.RefinementCtx
) => {
  const cycleIds = new Set(findParentCycleIds(nodes));

  if (cycleIds.size === 0) {
    return;
  }

  for (const [index, node] of nodes.entries()) {
    if (cycleIds.delete(node.id)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Node is part of a parent cycle: ${node.id}`,
        path: ["nodes", index, "parentId"],
      });
    }
  }
};

export type DesignDocument = z.infer<typeof designDocumentSchema>;
export type ArtboardNodeDocument = z.infer<typeof artboardNodeSchema>;
export type DocumentAsset = z.infer<typeof documentAssetSchema>;
export type EmptyNodeDocument = z.infer<typeof emptyNodeSchema>;
export type GroupNodeDocument = z.infer<typeof groupNodeSchema>;
export type ImageNodeDocument = z.infer<typeof imageNodeSchema>;
export type ImageMimeTypeDocument = z.infer<typeof imageMimeTypeSchema>;
export type NodeDocument = z.infer<typeof nodeSchema>;
export type RasterAssetDocument = z.infer<typeof rasterAssetSchema>;
export type ShapeKindDocument = z.infer<typeof shapeKindSchema>;
export type ShapePointDocument = z.infer<typeof shapePointSchema>;
export type ShapeNodeDocument = z.infer<typeof shapeNodeSchema>;
export type TextNodeDocument = z.infer<typeof textNodeSchema>;
export type LocalFontDocument = z.infer<typeof localFontSchema>;
export type PathNodeDocument = z.infer<typeof pathNodeSchema>;
export type TransformDocument = z.infer<typeof transformSchema>;
export type WarpDocument = z.infer<typeof warpSchema>;
export type VectorContourDocument = z.infer<typeof vectorContourSchema>;
export type VectorFillRuleDocument = z.infer<typeof vectorFillRuleSchema>;
export type VectorHandleDocument = z.infer<typeof vectorHandleSchema>;
export type VectorNodeDocument = z.infer<typeof vectorNodeSchema>;
export type VectorPointTypeDocument = z.infer<typeof vectorPointTypeSchema>;
export type VectorSegmentDocument = z.infer<typeof vectorSegmentSchema>;
export type VectorStrokeLineCapDocument = z.infer<
  typeof vectorStrokeLineCapSchema
>;
export type VectorStrokeLineJoinDocument = z.infer<
  typeof vectorStrokeLineJoinSchema
>;
