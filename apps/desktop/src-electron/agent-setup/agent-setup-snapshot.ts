import path from "node:path";
import type {
  DesktopAgentId,
  DesktopAgentSetupSnapshot,
  DesktopAgentStatus,
} from "@punchpress/desktop-ipc";
import { exists, fileToWrite, loadConfig } from "./agent-config-load.js";
import { configStateOf } from "./agent-config-state.js";
import {
  AGENT_TARGETS,
  type AgentTarget,
  agentFallback,
} from "./agent-targets.js";

const APP_DIRS = ["/Applications", "Applications"];
const BIN_DIRS = [
  ".local/bin",
  "/opt/homebrew/bin",
  "/usr/local/bin",
  ".bun/bin",
  ".npm-global/bin",
];

export const getAgentSetupSnapshot = async ({
  clients,
  home,
  url,
}: {
  clients: string[];
  home: string;
  url: string;
}): Promise<DesktopAgentSetupSnapshot> => {
  const entries = Object.entries(AGENT_TARGETS) as [
    DesktopAgentId,
    AgentTarget,
  ][];
  const agents = await Promise.all(
    entries.map(([id, target]) =>
      agentStatus({ clients, home, id, target, url })
    )
  );
  const otherClients = clients.filter(
    (client) => !entries.some(([, target]) => target.matchesClient.test(client))
  );

  return { agents, otherClients, url };
};

const agentStatus = async ({
  clients,
  home,
  id,
  target,
  url,
}: {
  clients: string[];
  home: string;
  id: DesktopAgentId;
  target: AgentTarget;
  url: string;
}): Promise<DesktopAgentStatus> => {
  const [installed, configs, writeFile] = await Promise.all([
    isInstalled(home, target),
    Promise.all(
      target.configFiles.map((file) => loadConfig(home, target, file))
    ),
    fileToWrite(home, target),
  ]);

  return {
    config: configStateOf(target, configs, url),
    configPath: `~/${writeFile.path}`,
    connectedClients: clients.filter((client) =>
      target.matchesClient.test(client)
    ),
    fallback: agentFallback(target, url),
    id,
    installed,
    name: target.name,
  };
};

const isInstalled = async (home: string, { install }: AgentTarget) => {
  const candidates = [
    ...(install.apps ?? []).flatMap((app) =>
      APP_DIRS.map((dir) => path.resolve(home, dir, app))
    ),
    ...(install.bins ?? []).flatMap((bin) =>
      BIN_DIRS.map((dir) => path.resolve(home, dir, bin))
    ),
    ...(install.dirs ?? []).map((dir) => path.join(home, dir)),
  ];
  const found = await Promise.all(candidates.map(exists));

  return found.includes(true);
};
