import {
  ARTBOARD_HEIGHT,
  ARTBOARD_WIDTH,
  createDefaultArtboardNode,
  createDefaultGroupNode,
  createDefaultNode,
  createDefaultShapeNode,
  createSolidAppearance,
} from "@punchpress/engine";
import {
  type AssetRecord,
  type NodeRecord,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";
import type { FrameDuplicate } from "./duplicate-frame";
import type { CreateNodeInput } from "./op-schema";
import { parseOptionFields } from "./option-fields";
import type { PreparedSvg } from "./place-svg";
import { type AgentFont, resolveFont } from "./resolve-font";
import { AgentOpError, type WorkingCopy } from "./working-copy";

export interface OpContext {
  copy: WorkingCopy;
  duplicates: FrameDuplicate[];
  defaultFont: AgentFont;
  defaultParentId: string;
  fonts: readonly AgentFont[];
  svgs: Map<number, PreparedSvg>;
  images: Map<number, AssetRecord>;
  opIndex: number;
}

const FRAME_GAP = 200;

export const createNode = (rawInput: CreateNodeInput, ctx: OpContext) => {
  const { copy } = ctx;
  const input = parseOptionFields(rawInput);

  if (input.type === "frame") {
    const base = createDefaultArtboardNode(
      input.name ?? `Frame ${copy.children(ROOT_PARENT_ID).length + 1}`
    );
    const record = {
      ...base,
      background:
        input.background === undefined ? base.background : input.background,
      height: input.height ?? ARTBOARD_HEIGHT,
      id: newId(copy, input.id, base.id),
      index: copy.indexAt(ROOT_PARENT_ID),
      meta: {},
      transform: {
        ...base.transform,
        x: input.x ?? nextFrameX(copy),
        y: input.y ?? 0,
      },
      typeName: "node",
      width: input.width ?? ARTBOARD_WIDTH,
    } as NodeRecord;
    copy.put(record);
    return record.id;
  }

  if (input.type === "group") {
    const children = input.childIds.map((childId) => copy.node(childId));
    const parentId = children[0].parentId;
    if (children.some((child) => child.parentId !== parentId)) {
      throw new AgentOpError("Grouped nodes must share a parent.");
    }
    const base = createDefaultGroupNode(input.name ?? "Group");
    const effects = input.effects ? { effects: input.effects } : {};
    const groupId = newId(copy, input.id, base.id);
    const bottom = children.reduce((lowest, child) =>
      child.index < lowest.index ? child : lowest
    );
    copy.put({
      ...base,
      ...effects,
      id: groupId,
      index: bottom.index,
      meta: {},
      parentId,
      typeName: "node",
    } as NodeRecord);
    for (const child of children) {
      copy.put({ ...child, parentId: groupId });
    }
    return groupId;
  }

  const parentId = input.parentId ?? ctx.defaultParentId;
  assertContainer(copy, parentId);
  const origin = copy.frameOrigin(parentId);
  const base: any =
    input.type === "text"
      ? { ...createDefaultNode(ctx.defaultFont), text: input.text }
      : {
          ...createDefaultShapeNode(input.shape),
          height: input.height,
          width: input.width,
        };
  const {
    id,
    type: _type,
    parentId: _p,
    index,
    x,
    y,
    rotation,
    scaleX,
    scaleY,
    font,
    fill,
    outline,
    ...fields
  } = input as any;
  const record = {
    ...base,
    ...fields,
    id: newId(copy, id, base.id),
    index: copy.indexAt(parentId, index),
    meta: {},
    parentId,
    transform: {
      rotation: rotation ?? 0,
      scaleX: scaleX ?? 1,
      scaleY: scaleY ?? 1,
      x: origin.x + (x ?? 0),
      y: origin.y + (y ?? 0),
    },
    typeName: "node",
  };
  if (font) record.font = resolveFont(ctx.fonts, font);
  if (fill) record.appearance = withFill(record.appearance, fill);
  if (outline !== undefined)
    record.appearance = withOutline(record.appearance, outline);
  copy.put(record as NodeRecord);
  return record.id;
};

export const newId = (
  copy: WorkingCopy,
  wanted: string | undefined,
  fallback: string
) => {
  if (wanted && copy.records.has(wanted)) {
    throw new AgentOpError(`Id ${wanted} is taken.`);
  }
  return wanted ?? fallback;
};

export const assertContainer = (copy: WorkingCopy, parentId: string) => {
  if (parentId === ROOT_PARENT_ID) return;
  const parent = copy.node(parentId);
  if (parent.type !== "artboard" && parent.type !== "group") {
    throw new AgentOpError(
      `${parentId} is a ${parent.type}; parents are frames, groups, or "root".`
    );
  }
};

export const withFill = (appearance: any, color: string) => ({
  ...appearance,
  fills: createSolidAppearance({ fill: color }).fills,
});

export const withOutline = (
  appearance: unknown,
  outline: { color: string; width: number } | null
) => {
  if (!appearance || typeof appearance !== "object")
    throw new AgentOpError("This node cannot own an outline.");
  const strokes = outline
    ? createSolidAppearance({
        stroke: outline.color,
        strokeWidth: outline.width,
        join: "round",
      }).strokes.map((stroke) => ({ ...stroke, align: "outside" }))
    : [];
  return { ...appearance, strokes };
};

export const nextFrameX = (copy: WorkingCopy) => {
  const frames = copy
    .children(ROOT_PARENT_ID)
    .filter((node) => node.type === "artboard") as any[];
  return frames.reduce(
    (right, frame) =>
      Math.max(right, frame.transform.x + frame.width + FRAME_GAP),
    0
  );
};
