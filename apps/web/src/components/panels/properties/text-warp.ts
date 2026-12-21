import type { Editor } from "@punchpress/engine";

export const textWarpState = (editor: Editor, nodeId: string) => {
  const node = editor.nodes.get(nodeId);
  const text = node?.type === "text" ? node : null;
  return {
    warp: text?.warp ?? null,
    warpAvailable:
      !!text &&
      editor.nodes.fonts.getAvailability(text.font) === "available" &&
      editor.nodes.fonts.getPreviewState(text.font) === "ready",
  };
};

export const setTextWarp = (editor: Editor, id: string, kind: string) => {
  editor.nodes.updateSelected({
    warp: editor.nodes.getDefaultWarp(kind, editor.nodes.get(id)),
  });
  if (kind === "circle") startWarpPathEditing(editor, id);
  else if (editor.tools.pathEditing.isActive(id))
    editor.tools.pathEditing.stop();
};

export const startWarpPathEditing = (editor: Editor, id: string) => {
  if (editor.tools.pathEditing.start(id)) editor.tools.setActive("node");
};
