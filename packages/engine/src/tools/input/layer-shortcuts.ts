import { BLEND_MODES, type BlendMode } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
const modes: Record<string, BlendMode> = {
  KeyN: "normal",
  KeyK: "darken",
  KeyM: "multiply",
  KeyB: "color-burn",
  KeyG: "lighten",
  KeyS: "screen",
  KeyD: "color-dodge",
  KeyO: "overlay",
  KeyF: "soft-light",
  KeyH: "hard-light",
  KeyE: "difference",
  KeyX: "exclusion",
  KeyU: "hue",
  KeyT: "saturation",
  KeyC: "color",
  KeyY: "luminosity",
};
export const layerShortcut = (editor: Editor, event: KeyboardEvent) => {
  const { code, altKey, shiftKey } = event;
  if (
    editor.tools.textEditing.nodeId ||
    editor.raster.cropSession ||
    editor.pixelSelection.isQuickMask
  )
    return false;
  if (event.metaKey || event.ctrlKey) {
    const action =
      code === "KeyE"
        ? shiftKey
          ? altKey
            ? "stamp-visible"
            : "merge-visible"
          : altKey
            ? null
            : "merge"
        : code === "KeyC" && shiftKey && !altKey
          ? "copy-merged"
          : null;
    if (!action) return false;
    event.preventDefault();
    if (!event.repeat) void editor.nodes.composite(action);
    return true;
  }
  if (code === "Slash" && !shiftKey && !altKey) {
    event.preventDefault();
    if (!event.repeat) editor.nodes.toggleAlphaLock();
    return true;
  }
  if (!shiftKey) return false;
  const node = editor.nodes.activeLayer;
  if (!node || !("opacity" in node)) return false;
  const current =
    "blendMode" in node && node.blendMode ? node.blendMode : "normal";
  const step =
    code === "Equal" || code === "NumpadAdd"
      ? 1
      : code === "Minus" || code === "NumpadSubtract"
        ? -1
        : 0;
  const mode = altKey
    ? modes[code]
    : step
      ? BLEND_MODES[
          (BLEND_MODES.indexOf(current) + step + BLEND_MODES.length) %
            BLEND_MODES.length
        ]
      : null;
  if (!mode) return false;
  event.preventDefault();
  editor.nodes.setBlend(mode);
  return true;
};
