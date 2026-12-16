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
  mountCanvas = true,
  showCanvas = true,
  studioChrome,
  style,
}: {
  children?: ReactNode;
  mountCanvas?: boolean;
  showCanvas?: boolean;
  studioChrome?: ReactNode;
  style?: CSSProperties;
}) => {
  return (
    <Designer style={style}>
      <DesignerContent>
        {mountCanvas && (
          <div
            aria-hidden={!showCanvas || undefined}
            className={
              showCanvas
                ? "absolute inset-0"
                : "pointer-events-none invisible absolute inset-0"
            }
            inert={!showCanvas || undefined}
          >
            <CanvasSurface clipboardEnabled={showCanvas} />
            {studioChrome}
          </div>
        )}
        {children}
      </DesignerContent>
    </Designer>
  );
};

const CanvasSurface = ({ clipboardEnabled }: { clipboardEnabled: boolean }) => {
  const { InFrontOfTheCanvas } = useComponents();

  useEditorClipboardEvents(useEditor(), clipboardEnabled);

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
