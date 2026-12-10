import type { CSSProperties, ReactNode } from "react";
import { Canvas } from "../components/canvas/canvas";
import {
  Designer,
  DesignerCanvas,
  DesignerContent,
} from "../components/designer/designer";
import { useEditor } from "../editor-react/use-editor";
import { useEditorClipboardEvents } from "../editor-react/use-editor-clipboard-events";
import { useComponents } from "./components-context";

// The canvas fills the container; slot content and children float over it.
// Clipboard handling lives here, under any toast provider a layout adds.
export const EditorCanvasLayout = ({
  children,
  style,
}: {
  children?: ReactNode;
  style?: CSSProperties;
}) => {
  const { InFrontOfTheCanvas } = useComponents();

  useEditorClipboardEvents(useEditor());

  return (
    <Designer style={style}>
      <DesignerContent>
        <DesignerCanvas>
          <Canvas />
        </DesignerCanvas>
        {InFrontOfTheCanvas ? <InFrontOfTheCanvas /> : null}
        {children}
      </DesignerContent>
    </Designer>
  );
};
