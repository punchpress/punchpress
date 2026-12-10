import type { Editor } from "@punchpress/engine";
import { useRef } from "react";
import { createConfiguredEditor } from "../editor-react/create-configured-editor";
import type { PunchPressEditorProps } from "./types";

type EditorInstanceOptions = Pick<
  PunchPressEditorProps,
  "editor" | "fontFaces" | "localFonts" | "snapshot"
>;

// Adopts a host-owned editor, or creates one (once) and loads `snapshot`.
export const useEditorInstance = ({
  editor,
  fontFaces,
  localFonts,
  snapshot,
}: EditorInstanceOptions): Editor => {
  const ownEditorRef = useRef<Editor | null>(null);

  if (editor) {
    return editor;
  }

  if (!ownEditorRef.current) {
    const ownEditor = createConfiguredEditor({ fontFaces, localFonts });

    if (snapshot) {
      ownEditor.loadDocument(snapshot);
      ownEditor.markDocumentSaved();
    }

    ownEditorRef.current = ownEditor;
  }

  return ownEditorRef.current;
};
