import { type CSSProperties, useMemo } from "react";
import { ColorRangeDialog } from "../components/color-range/color-range-dialog";
import { MergeCurvesProvider } from "../components/editor/merge-curves-confirmation";
import { ModifySelectionDialog } from "../components/pixel-selection/modify-selection-dialog";
import { PixelSelectionDialogHost } from "../components/pixel-selection/pixel-selection-dialog-host";
import { EditorToastRegistration } from "../components/ui/editor-toasts";
import { ToastProvider } from "../components/ui/toast";
import { TooltipProvider } from "../components/ui/tooltip";
import { STUDIO_COMPONENTS } from "./default-components";
import { EditorCanvasLayout } from "./editor-canvas-layout";
import { EditorRoot } from "./editor-root";
import type { PunchPressProps } from "./types";

// Studio, the standalone app's UI: tools on a rail down the left, the
// selection's settings and a docked Layers panel on the right, the canvas
// filling the rest. Not part of the embeddable package.
export const PunchPress = ({
  children,
  components,
  ...editorProps
}: PunchPressProps) => {
  const { canvasSlots, chrome } = useMemo(() => {
    const { CommandMenu, Inspector, ToolRail, TopBar, ...canvas } = {
      ...STUDIO_COMPONENTS,
      ...components,
    };

    return {
      canvasSlots: canvas,
      chrome: { CommandMenu, Inspector, ToolRail, TopBar },
    };
  }, [components]);
  const { CommandMenu, Inspector, ToolRail, TopBar } = chrome;
  const style = {
    "--desktop-chrome-height": TopBar ? "40px" : "0px",
    "--desktop-drag-left-inset": "0px",
  } as CSSProperties;

  return (
    <EditorRoot {...editorProps} components={canvasSlots}>
      <TooltipProvider delay={0}>
        <ToastProvider>
          <EditorToastRegistration />
          <MergeCurvesProvider>
            <EditorCanvasLayout style={style}>
              {TopBar ? <TopBar /> : null}
              {ToolRail ? <ToolRail /> : null}
              {Inspector ? <Inspector /> : null}
              {children}
              {CommandMenu ? <CommandMenu /> : null}
              <ColorRangeDialog />
              <ModifySelectionDialog />
              <PixelSelectionDialogHost />
            </EditorCanvasLayout>
          </MergeCurvesProvider>
        </ToastProvider>
      </TooltipProvider>
    </EditorRoot>
  );
};
