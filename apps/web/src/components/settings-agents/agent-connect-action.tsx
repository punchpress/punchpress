import type { DesktopAgentStatus } from "@punchpress/desktop-ipc";
import { LoadingIcon } from "@/components/icons/status";
import { Button } from "@/components/ui/button";
import { AGENT_ICONS } from "./agent-icons";
import { getAgentConnectState } from "./agent-row-state";
import { useAgentSetupContext } from "./agent-setup-context";
import { SettingsGroup } from "./settings-group";

export const AgentConnectAction = ({
  agent,
}: {
  agent: DesktopAgentStatus;
}) => {
  const { edit, edits } = useAgentSetupContext();
  const state = getAgentConnectState(agent);
  const isPending = edits[agent.id]?.kind === "pending";
  const Icon = AGENT_ICONS[agent.id];

  if (state.kind === "broken") {
    return null;
  }

  if (state.kind === "added") {
    return (
      <div className="flex shrink-0 items-center gap-2">
        <span className="text-muted-foreground flex items-center gap-1.5 text-(length:--chrome-text)">
          <SettingsGroup.StatusDot />
          Added
        </span>
        <Button
          className="text-muted-foreground"
          disabled={isPending}
          onClick={() => edit(agent.id, "remove")}
          size="chrome"
          variant="ghost"
        >
          {isPending ? <LoadingIcon className="animate-spin" /> : null}
          Remove
        </Button>
      </div>
    );
  }

  const verb = state.kind === "stale" ? "Update in" : "Add to";

  return (
    <Button
      disabled={isPending}
      onClick={() => edit(agent.id, "add")}
      size="chrome"
    >
      {isPending ? <LoadingIcon className="animate-spin" /> : <Icon />}
      {verb} {agent.name}
    </Button>
  );
};
