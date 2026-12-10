import { z } from "zod";

const finiteNumber = z.number().refine(Number.isFinite, {
  message: "Expected a finite number.",
});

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

export type VectorContourDocument = z.infer<typeof vectorContourSchema>;
export type VectorFillRuleDocument = z.infer<typeof vectorFillRuleSchema>;
export type VectorHandleDocument = z.infer<typeof vectorHandleSchema>;
export type VectorPointTypeDocument = z.infer<typeof vectorPointTypeSchema>;
export type VectorSegmentDocument = z.infer<typeof vectorSegmentSchema>;
