import { type CSSProperties, lazy, Suspense, useState } from "react";
import { Designer, DesignerContent } from "../components/designer/designer";
import { MergeCurvesProvider } from "../components/editor/merge-curves-confirmation";
import { EditorToastRegistration } from "../components/ui/editor-toasts";
import { ToastProvider } from "../components/ui/toast";
import { TooltipProvider } from "../components/ui/tooltip";
import { loadStudioWorkspace } from "../platform/idle-prefetch";
import { EditorRoot } from "./editor-root";
import type { PunchPressProps } from "./types";

const LazyStudioWorkspace = lazy(() =>
  loadStudioWorkspace().then((module) => ({ default: module.StudioWorkspace }))
);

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

  const TopBar = components?.TopBar ?? null;
  const style = {
    "--desktop-chrome-height": TopBar ? "48px" : "0px",
    "--desktop-drag-left-inset": "0px",
  } as CSSProperties;

  return (
    <EditorRoot inputEnabled={showCanvas} {...editorProps}>
      <TooltipProvider delay={0}>
        <ToastProvider>
          <EditorToastRegistration />
          <MergeCurvesProvider>
            <Designer style={style}>
              <DesignerContent>
                {hasMountedCanvas && (
                  <Suspense fallback={null}>
                    <LazyStudioWorkspace
                      components={components}
                      showCanvas={showCanvas}
                    />
                  </Suspense>
                )}
                {TopBar ? <TopBar /> : null}
                {children}
              </DesignerContent>
            </Designer>
          </MergeCurvesProvider>
        </ToastProvider>
      </TooltipProvider>
    </EditorRoot>
  );
};
