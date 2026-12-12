import type { DesktopAgentId } from "@punchpress/desktop-ipc";
import { PointerIcon } from "@/components/canvas/tool-glyphs";
import type { Glyph } from "@/components/icons/icon";
import {
  AsteriskIcon,
  CableIcon,
  CodeIcon,
  ConsoleIcon,
  GithubIcon,
  OrbitIcon,
  TerminalIcon,
} from "@/components/icons/system";

export const AGENT_ICONS: Record<DesktopAgentId, Glyph> = {
  antigravity: OrbitIcon,
  "claude-code": AsteriskIcon,
  codex: TerminalIcon,
  copilot: GithubIcon,
  cursor: PointerIcon,
  opencode: ConsoleIcon,
  vscode: CodeIcon,
};

export const OtherAgentsIcon = CableIcon;
