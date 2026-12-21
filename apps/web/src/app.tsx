import { lazy, Suspense } from "react";
import { AppTopBar } from "./components/editor/app-top-bar";
import { StudioPanels } from "./components/layouts/studio/studio-panels";
import { PerformanceHudHost } from "./components/performance/performance-hud-host";
import { StudioSurface } from "./embed/punch-press";
import { PerformanceProvider } from "./performance/performance-provider";
import { DesktopAgentBridge } from "./platform/agent/desktop-agent-bridge";
import { DesktopNativeMenuBridge } from "./platform/desktop-menu/desktop-native-menu-bridge";
import { useEditorAutomationHandle } from "./platform/editor-automation-handle";
import { useIdlePrefetch } from "./platform/idle-prefetch";
import { roomLink } from "./platform/sync/room-link";
import {
  ThemePreferenceProvider,
  useThemePreference,
} from "./theme/theme-provider";
import { useWorkspace } from "./workspace/use-workspace";
import { WorkspaceProvider } from "./workspace/workspace-provider";

const APP_COMPONENTS = { TopBar: AppTopBar };
const LazyRoomSync = lazy(() =>
  import("./platform/sync/room-sync").then((module) => ({
    default: module.RoomSync,
  }))
);

export const App = () => {
  return (
    <ThemePreferenceProvider>
      <WorkspaceProvider>
        <StudioPanels>
          <StandaloneEditor />
        </StudioPanels>
      </WorkspaceProvider>
    </ThemePreferenceProvider>
  );
};

const StandaloneEditor = () => {
  const { activeEditor, isHome } = useWorkspace();
  const themePreference = useThemePreference();

  useEditorAutomationHandle(activeEditor);
  useIdlePrefetch(activeEditor);

  return (
    <StudioSurface
      showCanvas={!isHome}
      colorScheme={themePreference?.theme}
      className={"pp-selection-" + themePreference?.selectionColor}
      components={APP_COMPONENTS}
      editor={activeEditor}
    >
      <PerformanceProvider>
        {window.electron?.editorCommands && (
          <DesktopNativeMenuBridge isHome={isHome} />
        )}
        <DesktopAgentBridge isHome={isHome} />
        {!isHome && <PerformanceHudHost />}
        {roomLink ? (
          <Suspense fallback={null}>
            <LazyRoomSync link={roomLink} />
          </Suspense>
        ) : null}
      </PerformanceProvider>
    </StudioSurface>
  );
};
