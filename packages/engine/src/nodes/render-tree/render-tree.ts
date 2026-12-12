import { type NodeDocument, ROOT_PARENT_ID } from "@punchpress/punch-schema";
import type { Bounds } from "../../appearance/appearance-types";
import {
  type EffectPresentation,
  getEffectPresentation,
} from "../../appearance/effects/effect-filter";
import { getNodeEffects } from "../../appearance/effects/effect-model";
import { getPaintUnits } from "../../appearance/masks/mask-plan";
import type { Editor } from "../../editor";
import { isCompositedNode } from "./composite-plan";
import type { PaintUnitEntry } from "./composite-plan-types";
import {
  createOutputInkReader,
  getEditorInkSource,
  unionBounds,
} from "./output-ink";
import {
  createSubtreeFacts,
  getExpandedGroupIds,
  hasActiveEffects,
  isDenseGroup,
} from "./render-tree-facts";
import { isContainerItem, shareRenderTree } from "./share-render-tree";

export { isContainerItem };

export interface RenderLayer {
  children: RenderItem[];
  clip: Bounds | null;
  effects: EffectPresentation | null;
  kind: "layer";
  nodeId: string;
  opacity: number;
}

export interface RenderLeaf {
  kind: "shell" | "surface";
  nodeId: string;
}

export interface RenderComposite {
  children: RenderItem[];
  kind: "composite";
  nodeId: string;
}

export type RenderItem = RenderComposite | RenderLayer | RenderLeaf;

export interface RenderTree {
  items: RenderItem[];
  placedNodeIds: string[];
}

interface RenderTreeInputs {
  editingNodeId: string | null;
  focusedGroupId: string | null;
  fontRevision: number;
  maskView: string | null;
  nodes: readonly unknown[];
  pathEditingNodeId: string | null;
}

const cacheByEditor = new WeakMap<
  object,
  { inputs: RenderTreeInputs; tree: RenderTree }
>();

export const getRenderTree = (editor: Editor): RenderTree => {
  const state = editor.getState();
  const inputs: RenderTreeInputs = {
    editingNodeId: state.editingNodeId ?? null,
    focusedGroupId: state.focusedGroupId ?? null,
    fontRevision: state.fontRevision ?? 0,
    maskView: editor.getMaskView(),
    nodes: state.nodes,
    pathEditingNodeId: state.pathEditingNodeId ?? null,
  };

  const cached = cacheByEditor.get(editor);

  if (
    cached &&
    (Object.keys(inputs) as (keyof RenderTreeInputs)[]).every((key) => {
      return cached.inputs[key] === inputs[key];
    })
  ) {
    return cached.tree;
  }

  const builtTree = buildRenderTree(editor, inputs);
  const tree = cached ? shareRenderTree(cached.tree, builtTree) : builtTree;

  cacheByEditor.set(editor, { inputs, tree });

  return tree;
};

const buildRenderTree = (
  editor: Editor,
  inputs: RenderTreeInputs
): RenderTree => {
  const expandedGroupIds = getExpandedGroupIds(editor, inputs);
  const facts = createSubtreeFacts(editor, inputs.maskView);
  const placedNodeIds: string[] = [];
  const readInk = createOutputInkReader(getEditorInkSource(editor));
  const getLayerEffects = (node: NodeDocument) => {
    const effects = getNodeEffects(node);

    if (node.type !== "group" || !hasActiveEffects(effects)) {
      return null;
    }

    const content = unionBounds(
      editor.getChildNodeIds(node.id).map(readInk).filter(Boolean) as Bounds[]
    );

    return getEffectPresentation(effects, content);
  };
  const getLayerClip = (node: NodeDocument) =>
    node.type === "artboard"
      ? (editor.getNodeWorldBounds(node.id) ?? null)
      : null;

  const visit = (parentId: string, inComposite = false): RenderItem[] => {
    const siblings = editor
      .getChildNodeIds(parentId)
      .map((nodeId: string) => editor.getNode(nodeId))
      .filter((node: NodeDocument | null): node is NodeDocument =>
        Boolean(node)
      );

    return (getPaintUnits(siblings) as PaintUnitEntry[]).flatMap((unit) => {
      if (unit.kind === "node") {
        if (
          inComposite ||
          unit.node.id === inputs.editingNodeId ||
          !isCompositedNode(unit.node, inputs.maskView)
        ) {
          return visitNode(unit.node, inComposite);
        }

        const items = visitNode(unit.node, true);
        return items.length > 0 ? [composite(unit.node.id, items)] : [];
      }

      if (unit.base.visible === false) {
        return [];
      }

      const members = [unit.base, ...unit.clipped];
      const plain =
        inComposite || members.some((node) => node.id === inputs.editingNodeId);
      const children = members.flatMap((node) =>
        visitNode(node, plain ? inComposite : true)
      );

      return plain ? children : [composite(unit.base.id, children)];
    });
  };

  const visitNode = (
    node: NodeDocument,
    inComposite: boolean
  ): RenderItem[] => {
    if (node.visible === false) {
      return [];
    }

    if (node.type === "group" || node.type === "artboard") {
      if (
        node.type === "group" &&
        !expandedGroupIds.has(node.id) &&
        isDenseGroup(editor, facts.getLeafCount(node.id), node.id) &&
        !facts.hasShadowedGroup(node.id) &&
        !facts.hasComposite(node.id)
      ) {
        placedNodeIds.push(node.id);

        return [
          {
            children: [{ kind: "surface", nodeId: node.id }],
            clip: null,
            effects: getLayerEffects(node),
            kind: "layer",
            nodeId: node.id,
            opacity: getOpacity(node),
          } satisfies RenderLayer,
        ];
      }

      return [
        {
          children: visit(node.id, inComposite),
          clip: getLayerClip(node),
          effects: getLayerEffects(node),
          kind: "layer",
          nodeId: node.id,
          opacity: getOpacity(node),
        } satisfies RenderLayer,
      ];
    }

    if (node.type === "empty") {
      return [];
    }

    placedNodeIds.push(node.id);

    return [{ kind: "shell", nodeId: node.id } satisfies RenderLeaf];
  };

  return { items: visit(ROOT_PARENT_ID), placedNodeIds };
};

const composite = (
  nodeId: string,
  children: RenderItem[]
): RenderComposite => ({
  children,
  kind: "composite",
  nodeId,
});

const getOpacity = (node: NodeDocument) =>
  typeof node.opacity === "number" ? node.opacity : 1;
