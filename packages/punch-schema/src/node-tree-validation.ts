import { z } from "zod";
import { ROOT_PARENT_ID } from "./constants";
import { addVectorChildEffectIssues } from "./effects-schema";
import { addMaskIssues } from "./mask-schema";
import type { NodeDocument } from "./schema";
import { findParentCycleIds } from "./tree-order";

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
      const parentNode = nodes.find((entry) => entry.id === node.parentId);

      if (!(
        parentNode?.type === "vector" ||
        parentNode?.type === "group" ||
        parentNode?.type === "artboard"
      )) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Path nodes may only have artboard parents, group parents, vector parents, or the root.",
          path: ["nodes", index, "parentId"],
        });
      }
    }

    if (node.type === "vector") {
      const childNodes = nodes.filter((entry) => entry.parentId === node.id);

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

      const childNodes = nodes.filter((entry) => entry.parentId === node.id);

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
  addMaskIssues(nodes, hasAsset, context);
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
