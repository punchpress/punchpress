import type {
  DesktopAgentSetupSnapshot,
  DesktopAgentStatus,
} from "@punchpress/desktop-ipc";

export type AgentConnectState =
  | { kind: "not-added" }
  | { kind: "added" }
  | { kind: "stale" }
  | { kind: "broken"; message: string };

export const getAgentConnectState = (
  agent: DesktopAgentStatus
): AgentConnectState => {
  const { config } = agent;

  switch (config.kind) {
    case "absent":
      return { kind: "not-added" };
    case "added":
      return config.current ? { kind: "added" } : { kind: "stale" };
    case "invalid":
    case "unreadable":
      return { kind: "broken", message: config.message };
  }
};

export const isAgentAdded = (agent: DesktopAgentStatus) => {
  return agent.config.kind === "added";
};

export const isAgentConnected = (agent: DesktopAgentStatus) => {
  return agent.connectedClients.length > 0;
};

export const countConnectedAgents = (snapshot: DesktopAgentSetupSnapshot) => {
  return (
    snapshot.agents.filter(isAgentConnected).length +
    snapshot.otherClients.length
  );
};
