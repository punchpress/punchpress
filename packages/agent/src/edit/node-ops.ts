import {
  createDefaultImageNode,
  getScaledImageNodeUpdate,
} from "@punchpress/engine";
import { type NodeRecord, ROOT_PARENT_ID } from "@punchpress/punch-schema";
import {
  assertContainer,
  createNode,
  newId,
  type OpContext,
  withFill,
  withOutline,
} from "./create-node";
import type { AgentOp } from "./op-schema";
import { parseOptionFields } from "./option-fields";
import { placeSvg } from "./place-svg";
import { resolveFont } from "./resolve-font";
import { AgentOpError, type WorkingCopy } from "./working-copy";

export type { OpContext } from "./create-node";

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

export const opHandlers: {
  [K in AgentOp["op"]]: (
    op: Extract<AgentOp, { op: K }>,
    ctx: OpContext
  ) => string[];
} = {
  create: (op, ctx) => [createNode(op.node, ctx)],
  delete: (op, { copy }) => {
    for (const nodeId of op.ids) {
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
