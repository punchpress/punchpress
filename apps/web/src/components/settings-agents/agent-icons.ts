import {
  AsteriskIcon,
  CableIcon,
  CodeXmlIcon,
  GithubIcon,
  MousePointer2Icon,
  OrbitIcon,
  SquareTerminalIcon,
  TerminalIcon,
} from "lucide-react";
import type { DesktopAgentId } from "@/platform/electron";

export const AGENT_ICONS: Record<DesktopAgentId, typeof TerminalIcon> = {
  antigravity: OrbitIcon,
  "claude-code": AsteriskIcon,
  codex: TerminalIcon,
  copilot: GithubIcon,
  cursor: MousePointer2Icon,
  opencode: SquareTerminalIcon,
  vscode: CodeXmlIcon,
};

export const OtherAgentsIcon = CableIcon;
