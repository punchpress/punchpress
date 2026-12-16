import { type CSSProperties, useMemo, useState } from "react";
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

export const PunchPress = (props: PunchPressProps) => (
  <StudioSurface {...props} />
);
export const StudioSurface = ({
  showCanvas = true,
  children,
  components,
  ...editorProps
}: PunchPressProps & { showCanvas?: boolean }) => {
  const [hasMountedCanvas, setHasMountedCanvas] = useState(showCanvas);
  if (showCanvas && !hasMountedCanvas) {
    setHasMountedCanvas(true);
  }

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
    "--desktop-chrome-height": TopBar ? "48px" : "0px",
    "--desktop-drag-left-inset": "0px",
  } as CSSProperties;

  const studioChrome = hasMountedCanvas ? (
    <>
      {ToolRail ? <ToolRail /> : null}
      {Inspector ? <Inspector /> : null}
    </>
  ) : null;

  return (
    <EditorRoot
      inputEnabled={showCanvas}
      {...editorProps}
      components={canvasSlots}
    >
      <TooltipProvider delay={0}>
        <ToastProvider>
          <EditorToastRegistration />
          <MergeCurvesProvider>
            <EditorCanvasLayout
              mountCanvas={hasMountedCanvas}
              showCanvas={showCanvas}
              studioChrome={studioChrome}
              style={style}
            >
              {TopBar ? <TopBar /> : null}
              {children}
              {showCanvas && (
                <>
                  {CommandMenu ? <CommandMenu /> : null}
                  <ColorRangeDialog />
                  <ModifySelectionDialog />
                  <PixelSelectionDialogHost />
                </>
              )}
            </EditorCanvasLayout>
          </MergeCurvesProvider>
        </ToastProvider>
      </TooltipProvider>
    </EditorRoot>
  );
};
