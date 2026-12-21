import type { Editor } from "@punchpress/engine";
import { BLEND_MODES, layerColorSchema } from "@punchpress/punch-schema";
import { layerControlTarget } from "@/components/panels/layers-panel/layer-control-target";
import {
  setTextWarp,
  textWarpState,
} from "@/components/panels/properties/text-warp";

const fontSizes = [12, 18, 24, 36, 48, 60, 72, 96, 120, 144, 200, 300];

export const getEditorChoices = (editor: Editor) => {
  const { nodes, selection } = editor;
  const ids = selection.ids;
  const node = ids.length === 1 ? nodes.get(ids[0]) : null;
  const text = node?.type === "text" ? node : null;
  const warp = text && textWarpState(editor, text.id);
  const blend = layerControlTarget(editor);
  return {
    blend: blend
      ? BLEND_MODES.map((value) => ({
          value,
          label: title(value),
          checked: (blend.blendMode ?? "normal") === value,
          run: () => nodes.setBlend(value),
        }))
      : [],
    color: ids.length
      ? (["none", ...layerColorSchema.options] as const).map((value) => ({
          value,
          label: title(value),
          checked: ids.every(
            (id) => (nodes.get(id)?.layerColor ?? "none") === value
          ),
          run: () =>
            nodes.updateMany(ids, {
              layerColor: value === "none" ? undefined : value,
            }),
        }))
      : [],
    size: text
      ? [...new Set([...fontSizes, text.fontSize])]
          .sort((a, b) => a - b)
          .map((size) => ({
            label: size + " px",
            value: String(size),
            checked: size === text.fontSize,
            run: () => selection.setProperty("fontSize", size),
          }))
      : [],
    warp:
      text && warp?.warpAvailable
        ? ["none", "arch", "wave", "circle", "slant"].map((value) => ({
            label: title(value),
            value,
            checked: text.warp.kind === value,
            run: () => {
              if (text.warp.kind !== value) setTextWarp(editor, text.id, value);
            },
          }))
        : [],
  };
};
const title = (key: string) =>
  key
    .split("-")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
