import { isValidIndexKey } from "@punchpress/store";
import { z } from "zod";

export const metaSchema = z.record(z.string(), z.unknown());

export const indexKeySchema = z.string().refine(isValidIndexKey, {
  message: "Expected a fractional index key.",
});

// Validates without copying, like tldraw's `T` validators: the stored record
// keeps the caller's reference so unchanged nodes stay identical.
export const createValidator = <T>(schema: z.ZodType<T>) => ({
  validate: (value: unknown) => {
    schema.parse(value);
    return value as T;
  },
});
