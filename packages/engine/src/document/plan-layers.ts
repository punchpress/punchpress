import { ROOT_PARENT_ID, type NodeDocument } from "@punchpress/punch-schema";
import { getPaintUnits } from "../appearance";
import type { Editor } from "../editor";
import { resolveSelectionPlane } from "../raster";
export type Action =
  | "merge"
  | "merge-visible"
  | "stamp-visible"
  | "copy-merged"
  | "rasterize";
export const planLayers = (
  editor: Editor,
  action: Action,
  ids: readonly string[]
) => {
  const first = editor.nodes.get(ids[0]);
  if (
    !first ||
    editor.tools.textEditing.nodeId ||
    editor.raster.cropSession ||
    editor.pixelSelection.isModal ||
    editor.pixelSelection.isQuickMask
  )
    return null;
  const plane = resolveSelectionPlane(editor, first.id);
  const frame = plane?.kind === "frame" ? editor.nodes.get(plane.id) : null;
  if (
    frame?.type === "artboard" &&
    (!frame.visible || (frame.locked && action !== "copy-merged"))
  )
    return null;
  const all = action !== "merge" && action !== "rasterize";
  const parentId = all
    ? plane?.kind === "frame"
      ? plane.id
      : ROOT_PARENT_ID
    : first.parentId;
  if (editor.nodes.get(parentId)?.type === "vector") return null;
  const siblings = editor.nodes
    .getChildIds(parentId)
    .map((id) => editor.nodes.get(id))
    .filter((node): node is NodeDocument => !!node);
  const selected = new Set(ids);
  if (action === "merge" && ids.length === 1) {
    const below = siblings[siblings.findIndex((n) => n.id === first.id) - 1];
    if (!below) return null;
    selected.add(below.id);
  }
  const effective = all
    ? getPaintUnits(siblings).flatMap((unit) =>
        unit.kind === "node"
          ? [unit.node]
          : unit.base.visible && unit.base.type !== "empty"
            ? [unit.base, ...unit.clipped]
            : []
      )
    : siblings;
  const sources = effective.filter(
    (n) =>
      n.type !== "artboard" &&
      n.type !== "empty" &&
      n.visible &&
      (all || selected.has(n.id))
  );
  if (!sources.length || (!all && sources.length !== selected.size))
    return null;
  if (
    action === "rasterize" &&
    (sources.length !== 1 || first.type === "image")
  )
    return null;
  if (action === "merge-visible" && sources.length < 2) return null;
  if (action === "merge" && "clipped" in sources[0] && sources[0].clipped)
    return null;
  return { sources, parentId };
};
