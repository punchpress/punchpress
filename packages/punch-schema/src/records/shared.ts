import { isValidIndexKey } from "@punchpress/store";
import { z } from "zod";

export const metaSchema = z.record(z.string(), z.unknown());

export const indexKeySchema = z.string().refine(isValidIndexKey, {
  message: "Expected a fractional index key.",
});

export const createValidator = <T>(schema: z.ZodType<T>) => ({
  validate: (value: unknown) => {
    schema.parse(value);
    return value as T;
  },
});
