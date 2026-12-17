import type { Editor } from "@punchpress/engine";

export const attachTextPointerSelection = (
  editor: Editor,
  input: HTMLInputElement
) => {
  let pointer: number | null = null;
  let anchor: number | null = null;

  const getOffset = (event: MouseEvent) => {
    const gap = editor.tools.textEditing.caretAt(event.offsetX);
    return gap === null ? null : [...input.value].slice(0, gap).join("").length;
  };

  const select = (offset: number) => {
    if (anchor === null) return;
    input.setSelectionRange(
      Math.min(anchor, offset),
      Math.max(anchor, offset),
      offset < anchor ? "backward" : "forward"
    );
  };

  const down = (event: PointerEvent) => {
    if (event.button === 0 && event.pointerType === "mouse")
      pointer = event.pointerId;
  };

  const start = (event: MouseEvent) => {
    if (pointer === null || event.detail !== 1 || event.button !== 0) return;
    const offset = getOffset(event);
    if (offset === null) return;
    event.preventDefault();
    input.focus({ preventScroll: true });
    input.setPointerCapture(pointer);
    anchor = event.shiftKey
      ? input.selectionDirection === "backward"
        ? input.selectionEnd
        : input.selectionStart
      : offset;
    select(offset);
  };

  const move = (event: PointerEvent) => {
    if (pointer !== event.pointerId || anchor === null) return;
    const offset = getOffset(event);
    if (offset !== null) select(offset);
  };

  const finish = (event: PointerEvent) => {
    if (pointer !== event.pointerId) return;
    anchor = null;
    pointer = null;
  };

  input.addEventListener("pointerdown", down);
  input.addEventListener("mousedown", start);
  input.addEventListener("pointermove", move);
  input.addEventListener("pointerup", finish);
  input.addEventListener("pointercancel", finish);
  input.addEventListener("lostpointercapture", finish);
  return () => {
    input.removeEventListener("pointerdown", down);
    input.removeEventListener("mousedown", start);
    input.removeEventListener("pointermove", move);
    input.removeEventListener("pointerup", finish);
    input.removeEventListener("pointercancel", finish);
    input.removeEventListener("lostpointercapture", finish);
  };
};
