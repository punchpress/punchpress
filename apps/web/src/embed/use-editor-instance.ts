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

// Adopts a host-owned editor, or creates one (once) and loads `snapshot`.
// A created editor picks up `fontFaces` the host passes later.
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
      ownEditor.loadDocument(snapshot);
      ownEditor.markDocumentSaved();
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

  return editor ?? (ownEditorRef.current as Editor);
};
