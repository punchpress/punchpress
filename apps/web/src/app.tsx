import { AppTopBar } from "./components/editor/app-top-bar";
import { StudioPanels } from "./components/layouts/studio/studio-panels";
import { PerformanceHud } from "./components/performance/performance-hud";
import { PunchPress } from "./embed/punch-press";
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

// The web and desktop app is one host of `<PunchPress>`: it owns tabs,
// document commands, the native menu bridge, and the perf HUD.
const StandaloneEditor = () => {
  const { activeEditor } = useWorkspace();
  const themePreference = useThemePreference();

  useEditorAutomationHandle(activeEditor);

  return (
    <PunchPress
      colorScheme={themePreference?.theme}
      components={APP_COMPONENTS}
      editor={activeEditor}
    >
      <PerformanceProvider>
        <DesktopNativeMenuBridge />
        <DesktopAgentBridge />
        <PerformanceHud />
        {roomLink ? <RoomSync link={roomLink} /> : null}
      </PerformanceProvider>
    </PunchPress>
  );
};
