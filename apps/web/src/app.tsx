import { EditorShell } from "./components/editor/editor-shell";
import { MergeCurvesProvider } from "./components/editor/merge-curves-confirmation";
import { ToastProvider } from "./components/ui/toast";
import { TooltipProvider } from "./components/ui/tooltip";
import { PerformanceProvider } from "./performance/performance-provider";
import { DesktopAgentBridge } from "./platform/agent/desktop-agent-bridge";
import { DesktopNativeMenuBridge } from "./platform/desktop-menu/desktop-native-menu-bridge";
import { roomLink } from "./platform/sync/room-link";
import { RoomSync } from "./platform/sync/room-sync";
import { ThemeProvider } from "./theme/theme-provider";
import { WorkspaceProvider } from "./workspace/workspace-provider";

export const App = () => {
  return (
    <ThemeProvider>
      <TooltipProvider delay={0}>
        <ToastProvider>
          <WorkspaceProvider>
            <PerformanceProvider>
              <MergeCurvesProvider>
                <DesktopNativeMenuBridge />
                <DesktopAgentBridge />
                <EditorShell />
                {roomLink ? <RoomSync link={roomLink} /> : null}
              </MergeCurvesProvider>
            </PerformanceProvider>
          </WorkspaceProvider>
        </ToastProvider>
      </TooltipProvider>
    </ThemeProvider>
  );
};
