import type { NodeDocument, PathNodeDocument } from "@punchpress/punch-schema";
import { measurePerf } from "../../document/perf/perf-hooks";
import { PERF_SPANS } from "../../document/perf/perf-labels";
import type { Editor } from "../../editor";
import {
  getNodePropertyIds,
  supportsNodeProperty,
} from "../../nodes/node-property-support";
import { isGroupNode } from "../../nodes/node-tree";
import { getShapeCornerRadiusSummary } from "../../nodes/shape/shape-engine";
import { getPropertyDescriptor } from "./property-descriptors";
import {
  getSelectionColors,
  setSelectionColor as setSelectionColorInternal,
} from "./selection-colors";
import {
  getPropertyTargetNodeIds,
  getSelectionKind,
  getSelectionPropertiesKeyFromState,
  type SelectionPropertiesState,
  type SelectionPropertyState,
} from "./selection-properties-types";

export type { SelectionPropertiesState, SelectionPropertyState };

const EMPTY_PROPERTIES: Record<string, SelectionPropertyState> = Object.freeze(
  {}
);
const VECTOR_AGGREGATE_PROPERTY_IDS: readonly string[] = [
  "appearance",
  "fillRule",
];

export const getVectorAggregatePropertyNodes = (
  editor: Editor,
  nodeId: string
): PathNodeDocument[] => {
  return editor
    .getChildNodeIds(nodeId)
    .map((childNodeId: string) => editor.getNode(childNodeId))
    .filter((node: NodeDocument | null): node is PathNodeDocument =>
      Boolean(node && node.type === "path")
    );
};

export const isVectorAggregatePropertySelection = (
  editor: Editor,
  nodeId: string
) => {
  const node = editor.getNode(nodeId);

  return (
    node?.type === "vector" &&
    editor.getPathEditingTargetNodeId(nodeId) === nodeId &&
    getVectorAggregatePropertyNodes(editor, nodeId).length > 1
  );
};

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

export const setSelectionProperty = (
  editor: Editor,
  propertyId: string,
  value: unknown,
  nodeIds: readonly string[] = editor.selectedNodeIds
) => {
  return setSelectionPropertyPerNode(editor, propertyId, () => value, nodeIds);
};

// Writes a value resolved per target node, for options whose stored value
// depends on the node (a warp kind becomes that node's default warp).
export const setSelectionPropertyPerNode = (
  editor: Editor,
  propertyId: string,
  resolveValue: (node: NodeDocument) => unknown,
  nodeIds: readonly string[] = editor.selectedNodeIds
) => {
  const descriptor = getPropertyDescriptor(propertyId);
  if (!descriptor) {
    return false;
  }

  const targetNodeIds = nodeIds
    .flatMap((nodeId) => {
      if (
        VECTOR_AGGREGATE_PROPERTY_IDS.includes(propertyId) &&
        isVectorAggregatePropertySelection(editor, nodeId)
      ) {
        return getVectorAggregatePropertyNodes(editor, nodeId).map(
          (node) => node.id
        );
      }

      return [editor.getPathEditingTargetNodeId(nodeId) || nodeId];
    })
    .filter((nodeId, index, values) => values.indexOf(nodeId) === index)
    .filter((nodeId) =>
      supportsNodeProperty(editor.getNode(nodeId), propertyId)
    );
  if (targetNodeIds.length === 0) {
    return false;
  }

  editor.updateNodes(targetNodeIds, (node: NodeDocument) => {
    const value = resolveValue(node);
    const nextValue =
      propertyId === "cornerRadius" &&
      node?.type === "shape" &&
      typeof value === "number"
        ? Math.min(
            Math.max(0, value),
            getShapeCornerRadiusSummary(node)?.max ?? Math.max(0, value)
          )
        : value;

    return descriptor.setValue(node, nextValue);
  });

  return true;
};

export const setSelectionColor = (
  editor: Editor,
  selectionColorId: string,
  value: string,
  nodeIds: readonly string[] = editor.selectedNodeIds
) => {
  return setSelectionColorInternal(editor, selectionColorId, value, nodeIds);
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
    // Serialized on first read: most readers only need the properties.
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

  // Callers usually pass the stored selection array, so identity skips the
  // key on unrelated store updates.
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
