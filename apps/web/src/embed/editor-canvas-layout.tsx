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

export const EditorCanvasLayout = ({
  children,
  showCanvas = true,
  style,
}: {
  children?: ReactNode;
  showCanvas?: boolean;
  style?: CSSProperties;
}) => {
  return (
    <Designer style={style}>
      <DesignerContent>
        {showCanvas && <CanvasSurface />}
        {children}
      </DesignerContent>
    </Designer>
  );
};

const CanvasSurface = () => {
  const { InFrontOfTheCanvas } = useComponents();

  useEditorClipboardEvents(useEditor());

  return (
    <>
      <DesignerCanvas>
        <Canvas />
      </DesignerCanvas>
      {InFrontOfTheCanvas ? (
        <div className="pointer-events-none absolute inset-0 z-[35] *:pointer-events-auto">
          <InFrontOfTheCanvas />
        </div>
      ) : null}
    </>
  );
};
