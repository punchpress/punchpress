import type { DesktopEditorMenuState } from "@punchpress/desktop-ipc";
import type { Editor } from "@punchpress/engine";
import { getCanGroupSelection } from "@/components/context-menus/node-context-menu-state";

type Actions = DesktopEditorMenuState["actions"];
type Commands = { [K in keyof Actions]: Actions[K] & { run: () => unknown } };

export const getEditorActions = (editor: Editor): Commands => {
  const { nodes, selection, viewport, pixelSelection: pixels } = editor;
  const ids = selection.ids;
  const id = ids.length === 1 ? ids[0] : undefined;
  const node = id ? nodes.get(id) : null;
  const layer = id ? nodes.getLayerRow(id) : null;
  const selected = ids.length > 0;
  const visible = ids.every((key) => nodes.isEffectivelyVisible(key));
  const images = ids
    .map((key) => nodes.get(key))
    .filter((node) => node?.type === "image");
  const copy = pixels.canEditPixels;
  const resolved = editor.getState().comments.showResolved;
  const zoom = (key: Parameters<typeof viewport.canNavigate>[0]) => ({
    enabled: viewport.canNavigate(key),
    run: () => viewport.navigate(key),
  });
  const composite = (key: Parameters<typeof nodes.canComposite>[0]) => ({
    enabled: nodes.canComposite(key),
    run: () => nodes.composite(key),
  });
  return {
    "edit-text": {
      enabled:
        node?.type === "text" &&
        !!nodes.getEditCapabilities(node.id)?.canEditText,
      run: () => node?.type === "text" && editor.tools.textEditing.start(node),
    },
    "reset-tracking": {
      enabled: node?.type === "text" && !!node.tracking,
      run: () => selection.setProperty("tracking", 0),
    },
    in: zoom("in"),
    out: zoom("out"),
    actual: zoom("actual"),
    all: zoom("all"),
    frame: zoom("frame"),
    selection: {
      ...zoom("selection"),
      label: id ? "Zoom to Layer" : "Zoom to Selection",
    },
    "new-layer": { enabled: true, run: () => nodes.addEmptyLayer() },
    artboard: { enabled: true, run: () => nodes.addArtboardInCurrentView() },
    duplicate: {
      enabled: copy || (selected && !pixels.isQuickMask),
      label: copy
        ? "Layer via Copy"
        : ids.length > 1
          ? "Duplicate Layers"
          : "Duplicate Layer",
      run: () => (copy ? pixels.layerViaCopy() : nodes.duplicate()),
    },
    "via-cut": {
      enabled: copy && !images.some((node) => node.alphaLocked),
      run: () => pixels.layerViaCut(),
    },
    group: {
      enabled: getCanGroupSelection(editor, ids),
      run: () => nodes.group(),
    },
    ungroup: { enabled: !!id && nodes.isGroup(id), run: () => nodes.ungroup() },
    front: {
      enabled: selected && !layer?.isFrontmost,
      run: () => nodes.bringToFront(),
    },
    back: {
      enabled: selected && !layer?.isBackmost,
      run: () => nodes.sendToBack(),
    },
    visibility: {
      enabled: selected,
      label: visible ? "Hide Layers" : "Show Layers",
      run: () => nodes.setLayersVisible(ids, !visible),
    },
    lock: { enabled: selected, run: () => nodes.lockLayers(ids) },
    convert: {
      enabled: !!id && editor.document.paths.canConvertShape(id),
      run: () => id && editor.document.paths.convertShape(id),
    },
    "clear-layers": {
      enabled: selected,
      run: () => selection.clearPreservingFocus(),
    },
    merge: {
      ...composite("merge"),
      label: ids.length > 1 ? "Merge Layers" : "Merge Down",
    },
    "merge-visible": composite("merge-visible"),
    "stamp-visible": composite("stamp-visible"),
    "copy-merged": composite("copy-merged"),
    rasterize: composite("rasterize"),
    "alpha-lock": {
      enabled: images.length > 0,
      checked: images.length > 0 && images.every((node) => node.alphaLocked),
      run: () => nodes.toggleAlphaLock(),
    },
    swap: { enabled: true, run: () => pixels.paint.swap() },
    reset: { enabled: true, run: () => pixels.paint.reset() },
    resolved: {
      enabled: true,
      checked: resolved,
      run: () => editor.collaboration.setShowResolvedComments(!resolved),
    },
    ...maskActions(editor, id),
  };
};

const maskActions = (editor: Editor, id?: string) => {
  const masks = editor.appearance.masks;
  const state = id ? masks.getLayerState(id) : null;
  const exists = !!state?.mask;
  const add = (from: Parameters<typeof masks.add>[0]) => ({
    enabled: !!id && masks.canAdd(from, id),
    run: () => masks.add(from, id),
  });
  const vector = (from: "hide" | "reveal") => ({
    enabled: !!id && masks.canAddVector(from, id),
    run: () => masks.addVector(from, id),
  });
  return {
    "mask-reveal": add("reveal"),
    "mask-hide": add("hide"),
    "mask-selection": add("selection"),
    "mask-transparency": add("transparency"),
    "mask-apply": {
      enabled: exists && !!id && editor.nodes.get(id)?.type === "image",
      run: () => masks.apply(id),
    },
    "mask-enable": {
      enabled: exists,
      checked: state?.mask === "enabled",
      run: () => masks.set({ enabled: state?.mask !== "enabled" }, id),
    },
    "mask-link": {
      enabled: exists,
      checked: !!state?.maskLinked,
      run: () => masks.set({ linked: !state?.maskLinked }, id),
    },
    "mask-invert": { enabled: exists, run: () => masks.invert(id) },
    "mask-delete": { enabled: exists, run: () => masks.delete(id) },
    "vector-reveal": vector("reveal"),
    "vector-hide": vector("hide"),
    "vector-path": {
      enabled: masks.canAddVector("path"),
      run: () => masks.addVector("path"),
    },
    "vector-delete": {
      enabled: !!state?.vectorMask,
      run: () => masks.deleteVector(id),
    },
  };
};
