import type { DesktopAgentStatus } from "@punchpress/desktop-ipc";
import { CodeSnippet } from "./code-snippet";

export const AgentFallback = ({ agent }: { agent: DesktopAgentStatus }) => {
  const { configPath, fallback } = agent;

  if (fallback.kind === "command") {
    return (
      <CodeSnippet
        copyLabel="Copy setup command"
        hint="Or run this in a terminal:"
        text={fallback.text}
      />
    );
  }

  return (
    <CodeSnippet
      copyLabel="Copy config snippet"
      hint={`Or put this under “${fallback.container}” in ${configPath}:`}
      text={fallback.text}
    />
  );
};
