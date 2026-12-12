import type { NodeDocument } from "@punchpress/punch-schema";
import { measurePerf } from "../../document/perf/perf-hooks";
import { PERF_SPANS } from "../../document/perf/perf-labels";
import type { Editor } from "../../editor";
import {
  getNodePropertyIds,
  supportsNodeProperty,
} from "../../nodes/node-property-support";
import { isGroupNode } from "../../nodes/node-tree";
import { getPropertyDescriptor } from "./property-descriptors";
import { getSelectionColors } from "./selection-colors";
import {
  getPropertyTargetNodeIds,
  getSelectionKind,
  getSelectionPropertiesKeyFromState,
  type SelectionPropertiesState,
  type SelectionPropertyState,
} from "./selection-properties-types";
import {
  getVectorAggregatePropertyNodes,
  isVectorAggregatePropertySelection,
  VECTOR_AGGREGATE_PROPERTY_IDS,
} from "./selection-property-mutations";

export type { SelectionPropertiesState, SelectionPropertyState };
export {
  getVectorAggregatePropertyNodes,
  isVectorAggregatePropertySelection,
  setSelectionColor,
  setSelectionProperty,
  setSelectionPropertyPerNode,
} from "./selection-property-mutations";

const EMPTY_PROPERTIES: Record<string, SelectionPropertyState> = Object.freeze(
  {}
);

const buildVectorAggregateSelectionProperties = (
  editor: Editor,
  nodeId: string
): SelectionPropertiesState => {
  const selectedNode = editor.getNode(nodeId);
  const selectedNodes = getVectorAggregatePropertyNodes(editor, nodeId);
  const properties = VECTOR_AGGREGATE_PROPERTY_IDS.reduce<
    Record<string, SelectionPropertyState>
  >((nextProperties, propertyId) => {
    if (
      !selectedNodes.every((node) => supportsNodeProperty(node, propertyId))
    ) {
      return nextProperties;
    }

    const propertyState = getPropertyState(selectedNodes, propertyId);

    if (propertyState) {
      nextProperties[propertyId] = propertyState;
    }

    return nextProperties;
  }, {});

  return {
    canDelete: false,
    properties:
      Object.keys(properties).length > 0 ? properties : EMPTY_PROPERTIES,
    selectionColors: getSelectionColors(editor, [nodeId]),
    selectedCount: 1,
    selectedNode,
    selectedNodeIds: [nodeId],
    selectionKind: "group",
  };
};

const getSharedPropertyIds = (
  selectedNodes: readonly NodeDocument[],
  selectionKind: SelectionPropertiesState["selectionKind"]
) => {
  if (!(selectedNodes.length > 0 && selectionKind !== "group")) {
    return [];
  }

  const sharedPropertyIds = getNodePropertyIds(selectedNodes[0]).filter(
    (propertyId) => {
      const descriptor = getPropertyDescriptor(propertyId);

      return Boolean(descriptor?.scopes.includes(selectionKind));
    }
  );

  return sharedPropertyIds.filter((propertyId) =>
    selectedNodes.every((node) => supportsNodeProperty(node, propertyId))
  );
};

const arePropertyValuesEqual = (left: unknown, right: unknown) => {
  return JSON.stringify(left) === JSON.stringify(right);
};

const getPropertyState = (
  selectedNodes: readonly NodeDocument[],
  propertyId: string
): SelectionPropertyState | null => {
  const descriptor = getPropertyDescriptor(propertyId);
  if (!descriptor) {
    return null;
  }

  const values = selectedNodes.map((node) => descriptor.getValue(node));
  const firstValue = values[0];
  const isMixed = values.some((value) => {
    return !(
      descriptor.isEqual?.(value, firstValue) ??
      arePropertyValuesEqual(value, firstValue)
    );
  });

  return {
    id: propertyId,
    isMixed,
    value: isMixed ? null : firstValue,
  };
};

const buildSelectionProperties = (
  editor: Editor,
  nodeIds: readonly string[]
): SelectionPropertiesState => {
  return measurePerf(PERF_SPANS.selectionPropertiesAggregate, () => {
    const selectedNodeIds = [...nodeIds];
    const singleSelectedNodeId =
      selectedNodeIds.length === 1 ? selectedNodeIds[0] : null;

    if (
      singleSelectedNodeId &&
      isVectorAggregatePropertySelection(editor, singleSelectedNodeId)
    ) {
      return buildVectorAggregateSelectionProperties(
        editor,
        singleSelectedNodeId
      );
    }

    const propertyTargetNodeIds = getPropertyTargetNodeIds(
      editor,
      selectedNodeIds
    );
    const selectedNodes = propertyTargetNodeIds
      .map((nodeId) => editor.getNode(nodeId))
      .filter((node): node is NodeDocument => Boolean(node));
    const selectionColors = getSelectionColors(editor, selectedNodeIds);
    const selectedNode = selectedNodes.length === 1 ? selectedNodes[0] : null;
    const selectionKind = getSelectionKind(selectedNodes);
    const propertyIds = getSharedPropertyIds(selectedNodes, selectionKind);
    const properties = propertyIds.reduce<
      Record<string, SelectionPropertyState>
    >((nextProperties, propertyId) => {
      const propertyState = getPropertyState(selectedNodes, propertyId);

      if (propertyState) {
        nextProperties[propertyId] = propertyState;
      }

      return nextProperties;
    }, {});
    const hasPathGuide = Boolean(
      selectedNode?.id && editor.getNodeEditCapabilities(selectedNode.id)?.guide
    );

    return {
      canDelete:
        selectionKind === "single" &&
        !isGroupNode(selectedNode) &&
        !hasPathGuide,
      properties:
        Object.keys(properties).length > 0 ? properties : EMPTY_PROPERTIES,
      selectionColors,
      selectedCount: selectedNodes.length,
      selectedNode,
      selectedNodeIds,
      selectionKind,
    };
  });
};

export const getNodePropertySupport = (
  node: NodeDocument | null | undefined
) => {
  const propertyIds = getNodePropertyIds(node);

  return {
    propertyIds,
    supports: (propertyId: string) => supportsNodeProperty(node, propertyId),
  };
};

export const getSelectionProperties = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selectedNodeIds
) => buildSelectionProperties(editor, nodeIds);

export const getSelectionPropertiesKey = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selectedNodeIds
) =>
  getSelectionPropertiesKeyFromState(buildSelectionProperties(editor, nodeIds));

export const getSelectionPropertiesSnapshot = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selectedNodeIds
) => {
  const selectionProperties = buildSelectionProperties(editor, nodeIds);
  let key: string | null = null;

  return {
    get key() {
      key ??= getSelectionPropertiesKeyFromState(selectionProperties);
      return key;
    },
    selectionProperties,
  };
};

export const getCachedSelectionPropertiesSnapshot = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selectedNodeIds
) => {
  const state = editor.getState();
  const cachedSnapshot = editor.selectionPropertiesSnapshotCache;
  const isCurrent =
    cachedSnapshot &&
    cachedSnapshot.fontRevision === state.fontRevision &&
    cachedSnapshot.nodes === state.nodes;

  if (isCurrent && cachedSnapshot.nodeIdList === nodeIds) {
    return cachedSnapshot.snapshot;
  }

  const nodeIdsKey = nodeIds.join("\0");

  if (isCurrent && cachedSnapshot.nodeIdsKey === nodeIdsKey) {
    cachedSnapshot.nodeIdList = nodeIds;
    return cachedSnapshot.snapshot;
  }

  const snapshot = getSelectionPropertiesSnapshot(editor, nodeIds);

  editor.selectionPropertiesSnapshotCache = {
    fontRevision: state.fontRevision,
    nodeIdList: nodeIds,
    nodeIdsKey,
    nodes: state.nodes,
    snapshot,
  };

  return snapshot;
};
