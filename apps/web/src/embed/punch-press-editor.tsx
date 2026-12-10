import { EditorCanvasLayout } from "./editor-canvas-layout";
import { EditorRoot } from "./editor-root";
import type { PunchPressEditorProps } from "./types";

// The bare canvas: selection, transform handles, path and text editing, and
// slots. Hosts build their own chrome from the hooks.
export const PunchPressEditor = ({
  children,
  ...props
}: PunchPressEditorProps) => {
  return (
    <EditorRoot {...props}>
      <EditorCanvasLayout>{children}</EditorCanvasLayout>
    </EditorRoot>
  );
};
