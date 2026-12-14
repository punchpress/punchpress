import type { NodeDocument } from "@punchpress/punch-schema";
import { getMaskPlan, getPaintUnits } from "../../appearance";
import type { Editor } from "../../editor";
import { buildNodeCapabilityGeometry } from "../node-capabilities";
import {
  buildCompositeNode,
  hasMaskView,
  isPlanEqual,
  type PlanReader,
} from "./composite-plan-node";
import type {
  CompositeContent,
  CompositeNode,
  CompositePlan,
  CompositeUnit,
  PaintUnitEntry,
} from "./composite-plan-types";
import { createOutputInkReader, getEditorInkSource } from "./output-ink";

export type { CompositeContent, CompositeNode, CompositePlan, CompositeUnit };

export const isCompositedNode = (node: NodeDocument, maskView: string | null) =>
  Boolean(getMaskPlan(node, { livePixels: true })) || maskView === node.id;

const cacheByEditor = new WeakMap<
  object,
  Map<string, { inputs: unknown[]; plan: CompositePlan }>
>();

export const getCompositePlan = (
  editor: Editor,
  nodeId: string,
  resize?: { nodeId: string; nodeUpdate: unknown }
) => {
  if (resize) {
    return getResizePlan(editor, nodeId, resize.nodeId, resize.nodeUpdate);
  }

  const state = editor.getState();
  const inputs = [
    state.nodes,
    state.fontRevision,
    editor.appearance.masks.getView(),
  ];
  let byId = cacheByEditor.get(editor);
  if (!byId) {
    byId = new Map();
    cacheByEditor.set(editor, byId);
  }
  const cached = byId.get(nodeId);
  if (cached?.inputs.every((input, index) => input === inputs[index])) {
    return cached.plan;
  }
  const built = buildPlan({ editor, preview: null }, nodeId);
  if (!built) {
    byId.delete(nodeId);
    return null;
  }
  const plan = cached && isPlanEqual(cached.plan, built) ? cached.plan : built;
  byId.set(nodeId, { inputs, plan });
  return plan;
};

const getResizePlan = (
  editor: Editor,
  nodeId: string,
  previewId: string,
  nodeUpdate: unknown
) => {
  const node = editor.nodes.get(previewId);
  if (!node) {
    return null;
  }

  const merged = {
    ...node,
    ...(nodeUpdate as object),
    ...("transform" in node
      ? {
          transform: {
            ...node.transform,
            ...((nodeUpdate as { transform?: object })?.transform || {}),
          },
        }
      : {}),
  } as NodeDocument;

  return buildPlan(
    {
      editor,
      preview: { geometry: buildNodeCapabilityGeometry(merged), node: merged },
    },
    nodeId
  );
};

const buildPlan = (
  reader: PlanReader,
  nodeId: string
): CompositePlan | null => {
  const { editor } = reader;
  const unit = buildRootUnit(reader, nodeId);
  if (!unit) {
    return null;
  }

  return {
    ink:
      reader.preview || hasMaskView(unit)
        ? null
        : createOutputInkReader(getEditorInkSource(editor))(nodeId),
    unit,
  };
};

const buildRootUnit = (
  reader: PlanReader,
  nodeId: string
): CompositeUnit | null => {
  const node = reader.editor.nodes.get(nodeId);
  if (!node) {
    return null;
  }
  const unit = getSiblingUnits(reader, node.parentId).find((candidate) =>
    candidate.kind === "clip"
      ? candidate.base.id === nodeId
      : candidate.node.id === nodeId
  );
  return unit ? buildUnit(reader, unit) : null;
};

const getSiblingUnits = (
  reader: PlanReader,
  parentId: string
): PaintUnitEntry[] => {
  const { editor, preview } = reader;
  const siblings = editor.nodes
    .getChildIds(parentId)
    .map((id: string) =>
      preview && id === preview.node.id ? preview.node : editor.nodes.get(id)
    )
    .filter((node: NodeDocument | null): node is NodeDocument => Boolean(node));

  return getPaintUnits(siblings) as PaintUnitEntry[];
};

const buildUnits = (reader: PlanReader, parentId: string): CompositeUnit[] =>
  getSiblingUnits(reader, parentId).flatMap((unit) => {
    const built = buildUnit(reader, unit);
    return built ? [built] : [];
  });

const buildUnit = (
  reader: PlanReader,
  unit: PaintUnitEntry
): CompositeUnit | null => {
  if (unit.kind === "node") {
    return unit.node.visible === false
      ? null
      : {
          kind: "node",
          node: buildCompositeNode(reader, unit.node, buildUnits),
        };
  }

  if (unit.base.visible === false) {
    return null;
  }

  return {
    base: buildCompositeNode(reader, unit.base, buildUnits),
    clipped: unit.clipped
      .filter((node) => node.visible !== false)
      .map((node) => buildCompositeNode(reader, node, buildUnits)),
    kind: "clip",
  };
};
