import { GithubIcon } from "lucide-react";
import { PointerIcon } from "@/components/canvas/tool-glyphs";
import type { Glyph } from "@/components/icons/icon";
import {
  AsteriskIcon,
  CableIcon,
  CodeIcon,
  ConsoleIcon,
  OrbitIcon,
  TerminalIcon,
} from "@/components/icons/system";
import type { DesktopAgentId } from "@/platform/electron";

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
