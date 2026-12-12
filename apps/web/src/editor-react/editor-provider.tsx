import type { Editor } from "@punchpress/engine";
import type { ReactNode } from "react";
import { EditorContext } from "./editor-context";

export const EditorProvider = ({
  children,
  editor,
}: {
  children?: ReactNode;
  editor: Editor;
}) => {
  return (
    <EditorContext.Provider value={editor}>{children}</EditorContext.Provider>
  );
};
