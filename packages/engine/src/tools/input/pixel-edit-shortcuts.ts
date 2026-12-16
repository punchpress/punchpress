import type { Editor } from "../../editor";

export const pixelEditShortcut = (
  editor: Editor,
  event: KeyboardEvent,
  key: string
) => {
  const { edit, paint } = editor.pixelSelection;
  if (
    editor.tools.textEditing.nodeId ||
    editor.tools.pathEditing.nodeId ||
    editor.raster.cropSession
  )
    return false;
  const command = event.metaKey || event.ctrlKey;
  if (edit.active) {
    if (["Tab", "Shift", "Control", "Meta", "Alt", " "].includes(event.key))
      return false;
    event.preventDefault();
    if (key === "escape" || (command && key === "z")) edit.cancel();
    if (key === "enter") void edit.commit();
    const v = edit.values;
    const step = event.shiftKey ? 10 : 1;
    if (v) {
      if (key === "arrowright" || key === "arrowleft")
        edit.setValue("x", v.x + (key === "arrowright" ? step : -step));
      if (key === "arrowup" || key === "arrowdown")
        edit.setValue("y", v.y + (key === "arrowdown" ? step : -step));
    }
    return true;
  }
  if (editor.pixelSelection.isModal) return false;
  if (key === "escape" && paint.sampling) {
    paint.setSampling(false);
    event.preventDefault();
    return true;
  }
  if (
    command &&
    !event.shiftKey &&
    (key === "t" || event.code === "KeyT") &&
    edit.canTransform
  ) {
    event.preventDefault();
    if (!event.repeat) void edit.begin();
    return true;
  }
  if (
    key === "alt" &&
    !command &&
    ["brush", "eraser", "bucket"].includes(editor.tools.active)
  ) {
    paint.setSampling(true);
    event.preventDefault();
    return true;
  }
  if (
    event.shiftKey ||
    event.altKey ||
    command ||
    !(key === "x" || key === "d") ||
    editor.tools.current.hasActiveSession()
  )
    return false;
  event.preventDefault();
  if (!event.repeat) {
    if (key === "x") paint.swap();
    else paint.reset();
  }
  return true;
};
