import { ARCH_BEND_LIMIT } from "@punchpress/engine";
import {
  colorSchema,
  dropShadowSchema,
  extrudeSchema,
  effectsSchema,
  warpSchema,
} from "@punchpress/punch-schema";
import { z } from "zod";

const id = z.string().min(1);
const color = z.string().describe("CSS color, e.g. #ff3366");

export const fontRef = z
  .union([
    z.object({ family: z.string(), style: z.string().optional() }),
    z.object({ postscriptName: z.string() }),
  ])
  .describe("A font from list_fonts. Style defaults to Regular.");

const warp = warpSchema
  .refine(
    (value) => value.kind !== "arch" || Math.abs(value.bend) <= ARCH_BEND_LIMIT,
    {
      message: `arch bend must be between -${ARCH_BEND_LIMIT} and ${ARCH_BEND_LIMIT}`,
    }
  )
  .describe(
    "Text warp. arch bend is the middle's offset in half text heights: 0.4 gentle, 1 strong, negative arches up."
  );

const effects = z
  .array(
    z.discriminatedUnion("kind", [
      dropShadowSchema.partial({
        id: true,
        enabled: true,
        blur: true,
        opacity: true,
      }),
      extrudeSchema.partial({ id: true, enabled: true, opacity: true }),
    ])
  )
  .transform((items) =>
    items.map((item, i) => ({
      id: `${item.kind === "extrude" ? "extrude" : "shadow"}-${i + 1}`,
      enabled: true,
      ...(item.kind === "drop-shadow" ? { blur: 0 } : {}),
      opacity: 1,
      ...item,
    }))
  )
  .pipe(effectsSchema)
  .optional();

const outline = z
  .object({
    color: colorSchema,
    width: z.number().positive(),
  })
  .strict()
  .nullable()
  .optional();

const placement = {
  x: z.number().optional(),
  y: z.number().optional(),
  rotation: z.number().optional().describe("Degrees."),
  scaleX: z.number().optional(),
  scaleY: z.number().optional(),
  opacity: z
    .number()
    .optional()
    .describe("0..1, clamped like the host's Opacity option."),
  visible: z.boolean().optional(),
};

const position = {
  parentId: id
    .optional()
    .describe('Frame, group, or "root". Defaults to the target frame.'),
  index: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Position among siblings, 0 = bottom. Defaults to the top."),
};

const createNode = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("frame"),
    id: id.optional(),
    name: z.string().optional(),
    x: z.number().optional(),
    y: z.number().optional(),
    width: z.number().positive().optional(),
    height: z.number().positive().optional(),
    background: color.nullable().optional(),
  }),
  z.object({
    type: z.literal("text"),
    id: id.optional(),
    ...position,
    ...placement,
    effects,
    outline,
    text: z.string(),
    font: fontRef.optional(),
    fontSize: z.number().positive().optional(),
    tracking: z.number().optional(),
    fill: color.optional(),
    appearance: z.any().optional(),
    warp: warp.optional(),
  }),
  z.object({
    type: z.literal("shape"),
    id: id.optional(),
    ...position,
    ...placement,
    effects,
    outline,
    shape: z.enum(["polygon", "ellipse", "star"]),
    width: z.number().positive(),
    height: z.number().positive(),
    cornerRadius: z.number().optional(),
    fill: color.optional(),
    appearance: z.any().optional(),
  }),
  z.object({
    type: z.literal("group"),
    id: id.optional(),
    name: z.string().optional(),
    effects,
    childIds: z.array(id).min(1).describe("Existing siblings to group."),
  }),
]);

const imageSource = z.union([
  z.object({
    url: z
      .string()
      .url()
      .regex(/^https?:\/\//i, "url must be http or https"),
  }),
  z.object({ path: z.string().min(1) }),
  z.object({ dataUrl: z.string().startsWith("data:image/") }),
  z.object({ assetId: z.string().startsWith("asset:") }),
]);

export const duplicateFrameInput = z
  .object({
    frame: id
      .optional()
      .describe("Source frame. Defaults to the target frame."),
    id: id.optional().describe("New frame id. Generated when omitted."),
    name: z.string().optional(),
    x: z
      .number()
      .optional()
      .describe("Canvas left. Defaults to right of the last frame."),
    y: z
      .number()
      .optional()
      .describe("Canvas top. Defaults to the source's top."),
  })
  .strict();

export const agentOpSchema = z.discriminatedUnion("op", [
  duplicateFrameInput.extend({ op: z.literal("duplicate_frame") }),
  z.object({ op: z.literal("create"), node: createNode }),
  z
    .object({
      op: z.literal("update"),
      id,
      ...placement,
      effects,
      outline,
      font: fontRef.optional(),
      fill: color.optional(),
      fontSize: z.number().positive().optional(),
      warp: warp.optional(),
      width: z.number().positive().optional(),
      height: z.number().positive().optional(),
    })
    .catchall(z.unknown())
    .describe(
      "Set fields on one node. Any record field (text, fontSize, appearance, background, width, height, name...) or x/y/rotation/scaleX/scaleY/opacity/visible."
    ),
  z.object({ op: z.literal("delete"), ids: z.array(id).min(1) }),
  z.object({
    op: z.literal("move"),
    ids: z.array(id).min(1),
    ...position,
  }),
  z
    .object({
      op: z.literal("place_svg"),
      id: id.optional(),
      ...position,
      name: z.string().optional(),
      svg: z.string().min(1),
      x: z.number().optional(),
      y: z.number().optional(),
    })
    .strict(),
  z.object({
    op: z.literal("place_image"),
    id: id.optional(),
    ...position,
    source: imageSource,
    name: z.string().optional(),
    x: z.number().optional(),
    y: z.number().optional(),
    width: z.number().positive().optional(),
    height: z.number().positive().optional(),
  }),
]);

export type AgentOp = z.infer<typeof agentOpSchema>;
export type CreateNodeInput = z.infer<typeof createNode>;
export type FontRefInput = z.infer<typeof fontRef>;
export type ImageSourceInput = z.infer<typeof imageSource>;
