import { useMemo } from "react";
import { Canvas } from "../components/canvas/canvas";
import { ColorRangeDialog } from "../components/color-range/color-range-dialog";
import { DesignerCanvas } from "../components/designer/designer";
import { ModifySelectionDialog } from "../components/pixel-selection/modify-selection-dialog";
import { PixelSelectionDialogHost } from "../components/pixel-selection/pixel-selection-dialog-host";
import { useEditor } from "../editor-react/use-editor";
import { useEditorClipboardEvents } from "../editor-react/use-editor-clipboard-events";
import { ComponentsContext, useComponents } from "./components-context";
import { STUDIO_COMPONENTS } from "./default-components";
import type { PunchPressComponents } from "./types";

interface StudioWorkspaceProps {
  components?: PunchPressComponents;
  showCanvas: boolean;
}

export const StudioWorkspace = ({
  components,
  showCanvas,
}: StudioWorkspaceProps) => {
  const { canvasSlots, chrome } = useMemo(() => {
    const {
      CommandMenu,
      Inspector,
      ToolRail,
      TopBar: _topBar,
      ...canvas
    } = {
      ...STUDIO_COMPONENTS,
      ...components,
    };

    return {
      canvasSlots: canvas,
      chrome: { CommandMenu, Inspector, ToolRail },
    };
  }, [components]);
  const { CommandMenu, Inspector, ToolRail } = chrome;

  return (
    <ComponentsContext.Provider value={canvasSlots}>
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
        {ToolRail ? <ToolRail /> : null}
        {Inspector ? <Inspector /> : null}
      </div>
      {showCanvas && (
        <>
          {CommandMenu ? <CommandMenu /> : null}
          <ColorRangeDialog />
          <ModifySelectionDialog />
          <PixelSelectionDialogHost />
        </>
      )}
    </ComponentsContext.Provider>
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
