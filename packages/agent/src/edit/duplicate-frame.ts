import { createId, type Editor, translateFrameChild } from "@punchpress/engine";
import { ROOT_PARENT_ID } from "@punchpress/punch-schema";
import { newId, nextFrameX, type OpContext } from "./create-node";
import type { AgentOp } from "./op-schema";
import { AgentOpError, type WorkingCopy } from "./working-copy";

export interface FrameDuplicate {
  frameId: string;
  idMap: Record<string, string>;
}

export const duplicateFrame = (
  op: Extract<AgentOp, { op: "duplicate_frame" }>,
  { copy, defaultParentId, duplicates }: OpContext
) => {
  const sourceId = op.frame ?? defaultParentId;
  if (!copy.hasNode(sourceId))
    throw new AgentOpError("Name a source frame from read_document.");
  const source = copy.node(sourceId);
  if (source.type !== "artboard")
    throw new AgentOpError(`${sourceId} is not a frame.`);
  const frameId = newId(copy, op.id, createId());
  const x = op.x ?? nextFrameX(copy);
  const y = op.y ?? source.transform.y;
  const dx = x - source.transform.x;
  const dy = y - source.transform.y;
  const children = copy.descendants(sourceId);
  const idMap = Object.fromEntries([
    [sourceId, frameId],
    ...children.map((id) => [id, createId()]),
  ]);
  copy.put({
    ...source,
    id: frameId,
    index: copy.indexAt(ROOT_PARENT_ID),
    name: op.name ?? `${source.name} copy`,
    transform: { ...source.transform, x, y },
  });
  for (const id of children) {
    const child = copy.node(id);
    const clone = { ...child, id: idMap[id], parentId: idMap[child.parentId] };
    copy.put(translateFrameChild(clone, dx, dy));
  }
  duplicates.push({ frameId, idMap });
  return [frameId];
};

export const copyEditedMasks = (
  editor: Editor,
  copy: WorkingCopy,
  idMap: Record<string, string>
) => {
  for (const [id, targetId] of Object.entries(idMap)) {
    const target = copy.records.get(targetId);
    if (target?.typeName !== "node" || !("mask" in target) || !target.mask)
      continue;
    const source = editor.nodes.get(id);
    if (source && "mask" in source && source.mask) {
      editor.maskSurfaces.copy(id, source.mask, targetId, {
        ...source.mask,
        bounds: target.mask.bounds,
      });
    }
  }
};
