import { z } from "zod";
import {
  PUNCH_PASTEBOARD_FILE_NAME,
  PUNCH_WORKSPACE_SCHEMA,
} from "./constants";
import { DocumentParseError, DocumentValidationError } from "./errors";

const finiteNumber = z.number().refine(Number.isFinite, {
  message: "Expected a finite number.",
});

export const workspaceFrameEntrySchema = z
  .object({
    background: z.string().min(1).nullable(),
    file: z.string().min(1),
    height: finiteNumber.refine((value) => value > 0, {
      message: "Expected a positive frame height.",
    }),
    id: z.string().min(1),
    locked: z.boolean(),
    name: z.string().min(1),
    width: finiteNumber.refine((value) => value > 0, {
      message: "Expected a positive frame width.",
    }),
    x: finiteNumber,
    y: finiteNumber,
  })
  .strict();

export const workspaceManifestSchema = z
  .object({
    comments: z.string().min(1).optional(),
    frames: z.array(workspaceFrameEntrySchema),
    pasteboard: z.string().min(1).optional(),
    schema: z.literal(PUNCH_WORKSPACE_SCHEMA),
  })
  .strict();

export type WorkspaceFrameEntry = z.infer<typeof workspaceFrameEntrySchema>;
export type WorkspaceManifest = z.infer<typeof workspaceManifestSchema>;

export const parseWorkspaceManifest = (contents: string): WorkspaceManifest => {
  let parsed: unknown;

  try {
    parsed = JSON.parse(contents);
  } catch (error) {
    throw new DocumentParseError("punchpress.json is not valid JSON.", {
      cause: error,
    });
  }

  const result = workspaceManifestSchema.safeParse(parsed);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new DocumentValidationError(`Invalid punchpress.json: ${details}`);
  }

  return result.data;
};

export const serializeWorkspaceManifest = (
  manifest: WorkspaceManifest
): string => {
  const validated = workspaceManifestSchema.parse(manifest);
  return `${JSON.stringify(validated, null, 2)}\n`;
};

const NON_SLUG_CHARS = /[^a-z0-9]+/g;
const EDGE_HYPHENS = /^-+|-+$/g;

export const slugifyFrameFileName = (
  name: string,
  usedFileNames: Set<string>
): string => {
  const rawSlug = name
    .trim()
    .toLowerCase()
    .replace(NON_SLUG_CHARS, "-")
    .replace(EDGE_HYPHENS, "");
  const baseSlug =
    rawSlug.length > 0 && rawSlug !== "pasteboard" ? rawSlug : "frame";

  let candidate = `${baseSlug}.svg`;
  let suffix = 2;

  while (
    usedFileNames.has(candidate) ||
    candidate === PUNCH_PASTEBOARD_FILE_NAME
  ) {
    candidate = `${baseSlug}-${suffix}.svg`;
    suffix += 1;
  }

  usedFileNames.add(candidate);
  return candidate;
};
