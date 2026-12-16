import type { Editor } from "../../packages/engine/src/index";
import type { NodeDocument } from "../../packages/punch-schema/src/index";
import { FuzzError } from "./errors";

const ROOT_PARENT_ID = "root";

export const semanticDocument = (editor: Editor) => {
  const indexById = new Map(
    editor.nodes.all.map((node, index) => [node.id, `node-${index}`])
  );

  return editor.nodes.all.map((node, index) => {
    const normalized = Object.fromEntries(
      Object.entries(node).map(([key, value]) => {
        if (key === "id") {
          return [key, `node-${index}`];
        }
        if (key === "parentId" && typeof value === "string") {
          return [
            key,
            value === ROOT_PARENT_ID ? ROOT_PARENT_ID : indexById.get(value),
          ];
        }
        return [key, normalizeValue(value, key)];
      })
    );
    return sortValue(normalized);
  });
};

export const documentHash = (editor: Editor) => {
  return hashText(stableStringify(semanticDocument(editor)));
};

export const sessionHash = (editor: Editor) => {
  const indexById = new Map(
    editor.nodes.all.map((node, index) => [node.id, `node-${index}`])
  );
  const state = editor.getState();
  const session = {
    activeTool: state.activeTool,
    editingNodeId: normalizeNodeId(state.editingNodeId, indexById),
    focusedGroupId: normalizeNodeId(state.focusedGroupId, indexById),
    pathEditingNodeId: normalizeNodeId(state.pathEditingNodeId, indexById),
    selectedNodeIds: state.selectedNodeIds.map((id) =>
      normalizeNodeId(id, indexById)
    ),
    viewport: {
      x: state.viewport.x,
      y: state.viewport.y,
      zoom: state.viewport.zoom,
    },
  };
  return hashText(stableStringify(session));
};

export const assertInvariants = (editor: Editor) => {
  assertTree(editor.nodes.all);
  checkLayerOrder(editor.nodes.all);
  assertFinite(editor.nodes.all, "nodes");
  assertSelection(editor);
  assertTool(editor);
  assertGeometry(editor);
  if (editor.history.hasOpenStep) {
    throw new FuzzError(
      "product-error",
      "invariant",
      "History has an open step after a completed fuzz action."
    );
  }
};

export const stableStringify = (value: unknown): string => {
  return JSON.stringify(sortValue(value));
};

const normalizeNodeId = (
  id: string | null | undefined,
  indexById: Map<string, string>
) => {
  if (!id) {
    return null;
  }
  return indexById.get(id) ?? "missing-node";
};

const normalizeValue = (value: unknown, key: string): unknown => {
  if (key === "id" && typeof value === "string") {
    return "<id>";
  }
  if (Array.isArray(value)) {
    return value.map((item) => normalizeValue(item, ""));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([childKey, childValue]) => [
        childKey,
        normalizeValue(childValue, childKey),
      ])
    );
  }
  return value;
};

const sortValue = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(sortValue);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([first], [second]) => first.localeCompare(second))
        .map(([key, child]) => [key, sortValue(child)])
    );
  }
  return value;
};

const hashText = (value: string) => {
  let hash = 2_166_136_261;
  for (const character of value) {
    hash ^= character.codePointAt(0) || 0;
    hash = Math.imul(hash, 16_777_619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
};

const assertTree = (nodes: readonly NodeDocument[]) => {
  const byId = new Map<string, NodeDocument>();
  for (const node of nodes) {
    if (byId.has(node.id)) {
      fail(`Duplicate node id: ${node.id}`);
    }
    byId.set(node.id, node);
  }

  for (const node of nodes) {
    if (node.parentId !== ROOT_PARENT_ID && !byId.has(node.parentId)) {
      fail(`Missing parent for ${node.id}: ${node.parentId}`);
    }
    const seen = new Set<string>([node.id]);
    let current = node;
    while (current.parentId !== ROOT_PARENT_ID) {
      if (seen.has(current.parentId)) {
        fail(`Parent cycle at ${node.id}`);
      }
      seen.add(current.parentId);
      const parent = byId.get(current.parentId);
      if (!parent) {
        fail(`Missing ancestor for ${node.id}: ${current.parentId}`);
        return;
      }
      current = parent;
    }
    if (node.type === "artboard" && node.parentId !== ROOT_PARENT_ID) {
      fail(`Artboard is not at root: ${node.id}`);
    }
    if (node.type === "path" && node.parentId !== ROOT_PARENT_ID) {
      const parent = byId.get(node.parentId);
      if (
        parent?.type !== "artboard" &&
        parent?.type !== "group" &&
        parent?.type !== "vector"
      ) {
        fail(`Invalid path parent: ${node.id}`);
      }
    }
    if (node.type === "vector") {
      for (const child of nodes.filter((entry) => entry.parentId === node.id)) {
        if (child.type !== "path") {
          fail(`Vector has non-path child: ${node.id}`);
        }
      }
    }
    if (node.type === "artboard") {
      for (const child of nodes.filter((entry) => entry.parentId === node.id)) {
        if (child.type === "artboard") {
          fail(`Artboard contains artboard child: ${node.id}`);
        }
      }
    }
  }
};

const assertSelection = (editor: Editor) => {
  const ids = new Set(editor.nodes.all.map((node) => node.id));
  const active = editor.nodes.activeLayerId;
  if (active ? !ids.has(active) : ids.size > 0) {
    fail("Active layer is missing from the document.");
  }
  for (const id of editor.selection.ids) {
    if (!ids.has(id)) {
      fail(`Selection points at missing node: ${id}`);
    }
  }
  if (editor.selection.focusedGroupId) {
    const group = editor.nodes.get(editor.selection.focusedGroupId);
    if (!group || !["group", "artboard", "vector"].includes(group.type)) {
      fail(`Invalid focused container: ${editor.selection.focusedGroupId}`);
    }
  }
  if (
    editor.tools.pathEditing.nodeId &&
    !ids.has(editor.tools.pathEditing.nodeId)
  ) {
    fail(
      `Path editing points at missing node: ${editor.tools.pathEditing.nodeId}`
    );
  }
  if (
    editor.tools.textEditing.nodeId &&
    !ids.has(editor.tools.textEditing.nodeId)
  ) {
    fail(
      `Text editing points at missing node: ${editor.tools.textEditing.nodeId}`
    );
  }
};

const assertTool = (editor: Editor) => {
  if (!editor.tools.has(editor.tools.active)) {
    fail(`Unknown active tool: ${editor.tools.active}`);
  }
  assertFinite(editor.viewport.getState(), "viewport");
};

const assertGeometry = (editor: Editor) => {
  for (const node of editor.nodes.all) {
    assertFinite(
      editor.nodes.getWorldBounds(node.id),
      `${node.id}.worldBounds`
    );
    assertFinite(
      editor.nodes.getRenderBounds(node.id),
      `${node.id}.renderBounds`
    );
    assertFinite(
      editor.nodes.getTransformBounds(node.id),
      `${node.id}.transformBounds`
    );
    assertFinite(editor.nodes.getGeometry(node.id), `${node.id}.geometry`);
  }
};

const assertFinite = (value: unknown, path: string) => {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      fail(`Non-finite number at ${path}`);
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertFinite(item, `${path}[${index}]`));
    return;
  }
  if (value && typeof value === "object") {
    Object.entries(value).forEach(([key, child]) => {
      if (typeof child !== "function") {
        assertFinite(child, `${path}.${key}`);
      }
    });
  }
};

const fail = (message: string): never => {
  throw new FuzzError("product-error", "invariant", message);
};

const checkLayerOrder = (nodes: readonly NodeDocument[]) => {
  const ancestors = [ROOT_PARENT_ID];
  for (const { id, parentId } of nodes) {
    while (ancestors.length && ancestors.at(-1) !== parentId) ancestors.pop();
    if (!ancestors.length) {
      fail(
        "Layer paint order split a subtree or placed a child before its parent."
      );
    }
    ancestors.push(id);
  }
};
