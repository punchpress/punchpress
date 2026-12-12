import { EditorCanvasLayout } from "./editor-canvas-layout";
import { EditorRoot } from "./editor-root";
import type { PunchPressEditorProps } from "./types";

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
