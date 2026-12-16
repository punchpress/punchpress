import { z } from "zod";
import { appearanceSchema } from "./appearance-schema";
import { effectsSchema } from "./effects-schema";
import { maskFields } from "./mask-schema";
import {
  vectorContourSchema,
  vectorFillRuleSchema,
} from "./vector-contour-schema";
import {
  VECTOR_STROKE_LINE_CAP_VALUES,
  VECTOR_STROKE_LINE_JOIN_VALUES,
} from "./vector-stroke-style";

export {
  addNodeTreeIssues,
  addParentCycleIssues,
} from "./node-tree-validation";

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

export const layerColorSchema = z.enum([
  "red",
  "orange",
  "yellow",
  "green",
  "blue",
  "purple",
]);
const baseNodeSchema = z
  .object({
    id: z.string().min(1),
    opacity: opacityNumber,
    parentId: parentIdSchema,
    visible: z.boolean(),
    name: z.string().min(1).optional(),
    locked: z.boolean().optional(),
    layerColor: layerColorSchema.optional(),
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

const characterStyleSchema = z
  .object({
    alternate: z
      .string()
      .regex(/^[a-z0-9]{4}-\d{1,5}$/)
      .optional(),
    baselineShift: finiteNumber.optional(),
    kerning: finiteNumber.optional(),
  })
  .strict();

export const textNodeSchema = baseNodeSchema
  .extend({
    ...maskFields,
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

const containerEffectsSchema = effectsSchema.refine(
  (effects): boolean =>
    effects.every((effect) => effect.kind === "drop-shadow"),
  "Extrude requires a text, shape or standalone path."
);

export const groupNodeSchema = baseNodeSchema
  .extend({
    ...maskFields,
    effects: containerEffectsSchema.optional(),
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
    ...maskFields,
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
    alphaLocked: z.boolean().optional(),
    ...maskFields,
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
    ...maskFields,
    compoundWrapper: z.boolean().optional(),
    effects: containerEffectsSchema.optional(),
    name: z.string().min(1),
    pathComposition: vectorPathCompositionSchema.optional(),
    transform: transformSchema,
    type: z.literal("vector"),
  })
  .strict();

export const pathNodeSchema = baseNodeSchema
  .extend({
    ...maskFields,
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

export type ArtboardNodeDocument = z.infer<typeof artboardNodeSchema>;
export type EmptyNodeDocument = z.infer<typeof emptyNodeSchema>;
export type GroupNodeDocument = z.infer<typeof groupNodeSchema>;
export type ImageNodeDocument = z.infer<typeof imageNodeSchema>;
export type ImageMimeTypeDocument = z.infer<typeof imageMimeTypeSchema>;
export type NodeDocument = z.infer<typeof nodeSchema>;
export type ShapeKindDocument = z.infer<typeof shapeKindSchema>;
export type ShapePointDocument = z.infer<typeof shapePointSchema>;
export type ShapeNodeDocument = z.infer<typeof shapeNodeSchema>;
export type TextNodeDocument = z.infer<typeof textNodeSchema>;
export type LocalFontDocument = z.infer<typeof localFontSchema>;
export type PathNodeDocument = z.infer<typeof pathNodeSchema>;
export type TransformDocument = z.infer<typeof transformSchema>;
export type WarpDocument = z.infer<typeof warpSchema>;
export type VectorNodeDocument = z.infer<typeof vectorNodeSchema>;
export type VectorStrokeLineCapDocument = z.infer<
  typeof vectorStrokeLineCapSchema
>;
export type VectorStrokeLineJoinDocument = z.infer<
  typeof vectorStrokeLineJoinSchema
>;
