import type { Editor } from "@punchpress/engine";
import type { ReactNode } from "react";
import { EditorContext } from "./editor-context";

// Gives host chrome outside the editor's container access to the editor
// (the one `onMount` hands over), so the hooks work there too.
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
