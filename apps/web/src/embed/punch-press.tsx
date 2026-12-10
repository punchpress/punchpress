import type { ReactNode } from "react";
import { Canvas } from "../components/canvas/canvas";
import {
  Designer,
  DesignerCanvas,
  DesignerContent,
} from "../components/designer/designer";
import { useComponents } from "./components-context";
import { PunchPressEditor } from "./punch-press-editor";
import type { PunchPressProps } from "./types";

export const PunchPress = ({
  children,
  hideUi = false,
  ...editorProps
}: PunchPressProps) => {
  return (
    <PunchPressEditor {...editorProps}>
      {hideUi ? (
        <CanvasOnly>{children}</CanvasOnly>
      ) : (
        <StudioUi>{children}</StudioUi>
      )}
    </PunchPressEditor>
  );
};

// The Studio layout: tools on a rail down the left, the selection's settings
// and a docked Layers panel on the right, the canvas filling the rest.
const StudioUi = ({ children }: { children?: ReactNode }) => {
  const {
    CommandMenu,
    InFrontOfTheCanvas,
    Inspector,
    ToolRail,
    TopBar,
    ZoomControl,
  } = useComponents();

  return (
    <Designer
      style={{
        "--desktop-chrome-height": TopBar ? "40px" : "0px",
        "--desktop-drag-left-inset": "0px",
      }}
    >
      <DesignerContent>
        {TopBar ? <TopBar /> : null}
        <DesignerCanvas>
          <Canvas toolbar={ZoomControl ? <ZoomControl /> : null} />
        </DesignerCanvas>
        {ToolRail ? <ToolRail /> : null}
        {Inspector ? <Inspector /> : null}
        {InFrontOfTheCanvas ? <InFrontOfTheCanvas /> : null}
        {children}
        {CommandMenu ? <CommandMenu /> : null}
      </DesignerContent>
    </Designer>
  );
};

const CanvasOnly = ({ children }: { children?: ReactNode }) => {
  const { InFrontOfTheCanvas } = useComponents();

  return (
    <DesignerCanvas>
      <Canvas />
      {InFrontOfTheCanvas ? <InFrontOfTheCanvas /> : null}
      {children}
    </DesignerCanvas>
  );
};
