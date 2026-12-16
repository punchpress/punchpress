import { AppTopBar } from "./components/editor/app-top-bar";
import { StudioPanels } from "./components/layouts/studio/studio-panels";
import { PerformanceHud } from "./components/performance/performance-hud";
import { StudioSurface } from "./embed/punch-press";
import { PerformanceProvider } from "./performance/performance-provider";
import { DesktopAgentBridge } from "./platform/agent/desktop-agent-bridge";
import { DesktopNativeMenuBridge } from "./platform/desktop-menu/desktop-native-menu-bridge";
import { useEditorAutomationHandle } from "./platform/editor-automation-handle";
import { roomLink } from "./platform/sync/room-link";
import { RoomSync } from "./platform/sync/room-sync";
import {
  ThemePreferenceProvider,
  useThemePreference,
} from "./theme/theme-provider";
import { useWorkspace } from "./workspace/use-workspace";
import { WorkspaceProvider } from "./workspace/workspace-provider";

const APP_COMPONENTS = { TopBar: AppTopBar };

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

  return (
    <StudioSurface
      showCanvas={!isHome}
      colorScheme={themePreference?.theme}
      className={"pp-selection-" + themePreference?.selectionColor}
      components={APP_COMPONENTS}
      editor={activeEditor}
    >
      <PerformanceProvider>
        {!isHome && <DesktopNativeMenuBridge />}
        <DesktopAgentBridge isHome={isHome} />
        {!isHome && <PerformanceHud />}
        {roomLink ? <RoomSync link={roomLink} /> : null}
      </PerformanceProvider>
    </StudioSurface>
  );
};
