import {
  ARTBOARD_HEIGHT,
  ARTBOARD_WIDTH,
  createDefaultArtboardNode,
  createDefaultGroupNode,
  createDefaultImageNode,
  createDefaultNode,
  createDefaultShapeNode,
  createSolidAppearance,
  getScaledImageNodeUpdate,
} from "@punchpress/engine";
import {
  type AssetRecord,
  type NodeRecord,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";
import type { AgentOp, CreateNodeInput } from "./op-schema";
import { parseOptionFields } from "./option-fields";
import { placeSvg, type PreparedSvg } from "./place-svg";
import { type AgentFont, resolveFont } from "./resolve-font";
import { AgentOpError, type WorkingCopy } from "./working-copy";

export interface OpContext {
  copy: WorkingCopy;
  defaultFont: AgentFont;
  defaultParentId: string;
  fonts: readonly AgentFont[];
  // New image assets by op index, created and uploaded before the batch.
  svgs: Map<number, PreparedSvg>;
  images: Map<number, AssetRecord>;
  opIndex: number;
}

const FRAME_GAP = 200;
const TRANSFORM_KEYS = ["x", "y", "rotation", "scaleX", "scaleY"] as const;
const RESERVED_KEYS = new Set([
  "op",
  "id",
  "type",
  "typeName",
  "parentId",
  "index",
  "meta",
  "transform",
  "assetId",
]);

// One handler per op: tldraw's `AgentActionUtil.applyAction`, minus the
// class registry. Each mutates the working copy and returns touched ids.
export const opHandlers: {
  [K in AgentOp["op"]]: (
    op: Extract<AgentOp, { op: K }>,
    ctx: OpContext
  ) => string[];
} = {
  create: (op, ctx) => [create(op.node, ctx)],
  delete: (op, { copy }) => {
    for (const nodeId of op.ids) {
      // Already gone with an ancestor or an emptied group earlier in this op.
      if (!copy.hasNode(nodeId)) continue;
      const node = copy.node(nodeId);
      for (const childId of copy.descendants(nodeId)) {
        copy.remove(childId);
      }
      copy.remove(nodeId);
      copy.pruneEmptyContainers(node.parentId);
    }
    return op.ids;
  },
  move: (op, { copy }) => {
    // No parentId = reorder within the current parent.
    const parentId = op.parentId ?? copy.node(op.ids[0]).parentId;
    if (
      !op.parentId &&
      op.ids.some((nodeId) => copy.node(nodeId).parentId !== parentId)
    ) {
      throw new AgentOpError(
        "Nodes reordered without parentId must share a parent."
      );
    }
    assertContainer(copy, parentId);
    const indices = copy.indicesAt(
      parentId,
      op.index,
      op.ids.length,
      new Set(op.ids)
    );

    for (const [order, nodeId] of op.ids.entries()) {
      const index = indices[order];
      const node = copy.node(nodeId);
      if (node.type === "artboard" && parentId !== ROOT_PARENT_ID) {
        throw new AgentOpError("Frames stay at the root.");
      }
      if (nodeId === parentId || copy.isAncestor(nodeId, parentId)) {
        throw new AgentOpError(`Cannot move ${nodeId} into itself.`);
      }
      // World coordinates are kept, so the node stays where it was drawn.
      copy.put({ ...node, index, parentId });
      copy.pruneEmptyContainers(node.parentId);
    }
    return op.ids;
  },
  place_svg: (op, ctx) => {
    const parentId = op.parentId ?? ctx.defaultParentId;
    assertContainer(ctx.copy, parentId);
    const svg = ctx.svgs.get(ctx.opIndex);
    if (!svg) throw new AgentOpError("Missing SVG artwork.");
    return placeSvg(ctx.copy, parentId, op, svg);
  },
  place_image: (op, ctx) => {
    const { copy } = ctx;
    const parentId = op.parentId ?? ctx.defaultParentId;
    assertContainer(copy, parentId);
    const loaded = ctx.images.get(ctx.opIndex);
    const assetId =
      loaded?.id ?? ("assetId" in op.source ? op.source.assetId : "");
    if (loaded) {
      copy.put(loaded);
    }
    const size = getImageSize(ctx, assetId);
    const base = createDefaultImageNode({
      height: size.h,
      name: op.name ?? "Image",
      width: size.w,
    });
    const origin = copy.frameOrigin(parentId);

    const { mimeType: _mimeType, src: _src, ...node } = base;
    // Display size is document px; pixels keep their own resolution.
    // One side given keeps the image's aspect.
    const width =
      op.width ?? (op.height ? (op.height * size.w) / size.h : size.w);
    const height = op.height ?? (width * size.h) / size.w;
    const record = {
      ...node,
      assetId,
      id: newId(copy, op.id, base.id),
      index: copy.indexAt(parentId, op.index),
      meta: {},
      parentId,
      baseHeight: height,
      baseWidth: width,
      height,
      pixelHeight: size.h,
      pixelWidth: size.w,
      transform: {
        ...base.transform,
        x: origin.x + (op.x ?? 0),
        y: origin.y + (op.y ?? 0),
      },
      typeName: "node",
      width,
    } as NodeRecord;
    copy.put(record);
    return [record.id];
  },
  update: (op, ctx) => {
    const { copy } = ctx;
    const node = copy.node(op.id) as any;
    const {
      op: _op,
      id: _id,
      font,
      fill,
      outline,
      ...fields
    } = parseOptionFields(op as Record<string, any>);
    const origin = copy.frameOrigin(node.parentId);
    const next = node.transform
      ? { ...node, transform: { ...node.transform } }
      : { ...node };

    for (const [key, value] of Object.entries(fields)) {
      if (RESERVED_KEYS.has(key)) {
        throw new AgentOpError(
          `${key} cannot be updated here${key === "parentId" || key === "index" ? "; use move" : ""}.`
        );
      }
      if ((TRANSFORM_KEYS as readonly string[]).includes(key)) {
        if (!node.transform || node.type === "group") {
          throw new AgentOpError(
            `A ${node.type} has no ${key} of its own; update its children.`
          );
        }
        next.transform[key] =
          key === "x"
            ? origin.x + value
            : key === "y"
              ? origin.y + value
              : value;
      } else if (
        node.type === "image" &&
        (key === "width" || key === "height")
      ) {
        // The engine's image resize: display box scales, pixels stay.
        Object.assign(
          next,
          getScaledImageNodeUpdate(
            next,
            key === "width" ? value / next.width : 1,
            key === "height" ? value / next.height : 1
          )
        );
      } else {
        next[key] = value;
      }
    }

    if (font) next.font = resolveFont(ctx.fonts, font);
    if (fill) next.appearance = withFill(next.appearance, fill);
    if (outline !== undefined)
      next.appearance = withOutline(next.appearance, outline);
    copy.put(next);

    if (node.type === "artboard") {
      shiftDescendants(
        copy,
        node.id,
        next.transform.x - node.transform.x,
        next.transform.y - node.transform.y
      );
    }
    return [node.id];
  },
};

const create = (rawInput: CreateNodeInput, ctx: OpContext) => {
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

const newId = (
  copy: WorkingCopy,
  wanted: string | undefined,
  fallback: string
) => {
  if (wanted && copy.records.has(wanted)) {
    throw new AgentOpError(`Id ${wanted} is taken.`);
  }
  return wanted ?? fallback;
};

const assertContainer = (copy: WorkingCopy, parentId: string) => {
  if (parentId === ROOT_PARENT_ID) return;
  const parent = copy.node(parentId);
  if (parent.type !== "artboard" && parent.type !== "group") {
    throw new AgentOpError(
      `${parentId} is a ${parent.type}; parents are frames, groups, or "root".`
    );
  }
};

// Replaces the fill list with one solid fill; strokes stay.
const withFill = (appearance: any, color: string) => ({
  ...appearance,
  fills: createSolidAppearance({ fill: color }).fills,
});

const withOutline = (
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

const nextFrameX = (copy: WorkingCopy) => {
  const frames = copy
    .children(ROOT_PARENT_ID)
    .filter((node) => node.type === "artboard") as any[];
  return frames.reduce(
    (right, frame) =>
      Math.max(right, frame.transform.x + frame.width + FRAME_GAP),
    0
  );
};

const shiftDescendants = (
  copy: WorkingCopy,
  frameId: string,
  dx: number,
  dy: number
) => {
  if (dx === 0 && dy === 0) return;
  for (const nodeId of copy.descendants(frameId)) {
    const node = copy.node(nodeId) as any;
    if (node.transform) {
      copy.put({
        ...node,
        transform: {
          ...node.transform,
          x: node.transform.x + dx,
          y: node.transform.y + dy,
        },
      });
    }
  }
};

const getImageSize = (ctx: OpContext, assetId: string) => {
  const asset = ctx.copy.records.get(assetId);
  if (asset?.typeName !== "asset") {
    throw new AgentOpError(`No asset ${assetId}.`);
  }
  return { h: asset.props.h, w: asset.props.w };
};
