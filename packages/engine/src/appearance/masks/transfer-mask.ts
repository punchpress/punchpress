import type { Editor } from "../../editor";
import { patchMaskSettings } from "./mask-link";
import { getMaskableNode } from "./mask-target";
export const transferMask = (
  editor: Editor,
  {
    from,
    to,
    part,
    copy,
  }: { from: string; to: string; part: "mask" | "vectorMask"; copy: boolean }
) => {
  const source = getMaskableNode(editor, from);
  const target = getMaskableNode(editor, to);
  const mask = source?.[part];
  if (!source || !target || source === target || !mask || target[part])
    return false;
  const live =
    "bounds" in mask
      ? { ...editor.maskSurfaces.getOutputMask(from, mask), assetId: null }
      : mask;
  const pinned = patchMaskSettings(editor, source, live, { linked: false });
  const moved = mask.linked
    ? patchMaskSettings(editor, { ...target, [part]: pinned }, pinned, {
        linked: true,
      })
    : pinned;
  if (moved.linked !== mask.linked) return false;
  editor.run(() => {
    editor.getState().updateNodeById(to, { [part]: moved });
    if (!copy) editor.getState().updateNodeById(from, { [part]: null });
  });
  return true;
};
