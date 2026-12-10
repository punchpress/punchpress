import type { Editor } from "@punchpress/engine";
import { ROOT_PARENT_ID } from "@punchpress/punch-schema";
import { getActiveAgentPresence } from "../presence/agent-presence";
import { createReadCopy, toFocusedNode } from "./to-focused";

// Cape `read_page`: the orient call. Everything an agent needs before its
// first write, small enough to read every time.
export const readDocument = (editor: Editor) => {
  const copy = createReadCopy(editor.store.getRecords());
  const top = copy.children(ROOT_PARENT_ID);
  const fonts = new Map<string, { family: string; style: string }>();

  for (const record of copy.records.values()) {
    if (record.typeName === "node" && record.type === "text") {
      fonts.set(record.font.postscriptName, { family: record.font.family, style: record.font.style });
    }
  }

  return {
    frames: top
      .filter((node) => node.type === "artboard")
      .map((frame: any) => ({
        id: frame.id,
        name: frame.name,
        x: frame.transform.x,
        y: frame.transform.y,
        width: frame.width,
        height: frame.height,
        background: frame.background,
        nodeCount: copy.descendants(frame.id).length,
      })),
    looseNodeIds: top.filter((node) => node.type !== "artboard").map((node) => node.id),
    selection: editor.selectedNodeIds,
    fonts: [...fonts.values()],
    missingFonts: editor.getMissingFonts().map((font) => ({ family: font.family, style: font.style })),
    agentsWorking: getActiveAgentPresence(editor).map((presence) => ({
      name: presence.name,
      nodeIds: presence.nodeIds,
    })),
  };
};

// Cape `read_layers`: a frame's (or node's) subtree, depth-limited.
export const readNodes = (editor: Editor, rootId: string, depth = Number.POSITIVE_INFINITY) => {
  const copy = createReadCopy(editor.store.getRecords());
  const walk = (parentId: string, level: number): unknown[] =>
    copy.children(parentId).map((child) => {
      const node = toFocusedNode(editor, copy, child);
      const children = level < depth ? walk(child.id, level + 1) : [];
      return children.length > 0 ? { ...node, children } : node;
    });

  if (rootId === ROOT_PARENT_ID) {
    return walk(ROOT_PARENT_ID, 1);
  }

  const root = toFocusedNode(editor, copy, copy.node(rootId));
  return [{ ...root, children: walk(rootId, 1) }];
};

export const readSelection = (editor: Editor) => {
  const copy = createReadCopy(editor.store.getRecords());
  return editor.selectedNodeIds
    .filter((nodeId) => copy.hasNode(nodeId))
    .map((nodeId) => toFocusedNode(editor, copy, copy.node(nodeId)));
};
