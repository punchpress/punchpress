import type { Editor } from "@punchpress/engine";
import { useEffect, useRef } from "react";
import {
  applyFontFaces,
  createConfiguredEditor,
} from "../editor-react/create-configured-editor";
import type { PunchPressEditorProps } from "./types";

type EditorInstanceOptions = Pick<
  PunchPressEditorProps,
  "assets" | "editor" | "fontFaces" | "localFonts" | "snapshot"
>;

export const useEditorInstance = ({
  assets,
  editor,
  fontFaces = [],
  localFonts = true,
  snapshot,
}: EditorInstanceOptions): Editor => {
  const ownEditorRef = useRef<Editor | null>(null);
  const appliedFontFacesRef = useRef("");
  const fontFacesKey = JSON.stringify(fontFaces);

  if (!(editor || ownEditorRef.current)) {
    const ownEditor = createConfiguredEditor({ assets, fontFaces, localFonts });

    if (snapshot) {
      ownEditor.document.load(snapshot);
      ownEditor.document.markSaved();
    }

    ownEditorRef.current = ownEditor;
    appliedFontFacesRef.current = fontFacesKey;
  }

  const ownEditor = editor ? null : ownEditorRef.current;

  useEffect(() => {
    if (!ownEditor || appliedFontFacesRef.current === fontFacesKey) {
      return;
    }

    appliedFontFacesRef.current = fontFacesKey;
    applyFontFaces(ownEditor, JSON.parse(fontFacesKey), localFonts);
  }, [fontFacesKey, localFonts, ownEditor]);

  useEffect(() => {
    return () => {
      ownEditorRef.current?.dispose();
      ownEditorRef.current = null;
    };
  }, []);

  return editor ?? (ownEditorRef.current as Editor);
};
