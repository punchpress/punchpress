import { getFontFaceKey, type LocalFontOption } from "@punchpress/punch-schema";
import { useEffect, useId } from "react";
import { useEditor } from "./use-editor";

export const useSampleFamily = (
  font: LocalFontOption,
  ready: boolean,
  compare: boolean
) => {
  const editor = useEditor();
  const alias = "specimen-" + useId().replace(/[^a-z0-9]/gi, "");
  useEffect(() => {
    if (ready) return;
    if (compare) {
      editor.nodes.fonts.preloadOptions([font]);
      return;
    }
    const project = editor.fonts.projectFonts.get(font.id);
    const source =
      project?.bytes ??
      "local(" +
        JSON.stringify(font.postscriptName) +
        "),local(" +
        JSON.stringify(font.fullName) +
        ")";
    const face = new FontFace(alias, source);
    document.fonts.add(face);
    return () => {
      document.fonts.delete(face);
    };
  }, [editor, font, ready, compare, alias]);
  if (ready) return { fontFamily: editor.nodes.fonts.getPreviewFamily(font) };
  const key = getFontFaceKey(font);
  return {
    fontFamily: alias + "," + JSON.stringify(font.family),
    fontStyle: key.style,
    fontWeight: key.weight,
  };
};
