import type {
  DesktopAgentFallback,
  DesktopAgentId,
} from "@punchpress/desktop-ipc";

export type ConfigFormatId = "json" | "jsonc" | "toml";

export interface ConfigFile {
  format: ConfigFormatId;
  // Relative to the home directory.
  path: string;
}

export interface AgentTarget {
  // Status reads every file. Add writes the first that exists, else the last.
  // Remove clears all of them.
  configFiles: readonly ConfigFile[];
  // The key holding MCP servers; Punch Press lives at `<container>.punchpress`.
  container: string;
  entry: (url: string) => Record<string, unknown>;
  fallbackCommand?: (url: string) => string;
  install: { apps?: string[]; bins?: string[]; dirs?: string[] };
  // Tested against the MCP clientInfo name of live sessions.
  matchesClient: RegExp;
  name: string;
  // Fields Add rewrites on an existing entry; the user's other fields stay.
  ownedKeys: readonly string[];
}

export const ENTRY_NAME = "punchpress";

export const AGENT_TARGETS: Record<DesktopAgentId, AgentTarget> = {
  "claude-code": {
    configFiles: [{ format: "json", path: ".claude.json" }],
    container: "mcpServers",
    entry: (url) => ({ type: "http", url }),
    fallbackCommand: (url) =>
      `claude mcp add --transport http --scope user ${ENTRY_NAME} ${url}`,
    install: { bins: ["claude"], dirs: [".claude"] },
    matchesClient: /^claude-code$/i,
    name: "Claude Code",
    ownedKeys: ["type", "url"],
  },
  codex: {
    configFiles: [{ format: "toml", path: ".codex/config.toml" }],
    container: "mcp_servers",
    entry: (url) => ({ url }),
    fallbackCommand: (url) => `codex mcp add ${ENTRY_NAME} --url ${url}`,
    install: { apps: ["Codex.app"], bins: ["codex"], dirs: [".codex"] },
    matchesClient: /^codex/i,
    name: "Codex",
    ownedKeys: ["url"],
  },
  cursor: {
    configFiles: [{ format: "json", path: ".cursor/mcp.json" }],
    container: "mcpServers",
    entry: (url) => ({ url }),
    install: { apps: ["Cursor.app"], bins: ["cursor"], dirs: [".cursor"] },
    matchesClient: /^cursor/i,
    name: "Cursor",
    ownedKeys: ["url"],
  },
  opencode: {
    configFiles: [
      { format: "jsonc", path: ".config/opencode/opencode.jsonc" },
      { format: "json", path: ".config/opencode/opencode.json" },
    ],
    container: "mcp",
    entry: (url) => ({ enabled: true, type: "remote", url }),
    install: { bins: ["opencode"], dirs: [".config/opencode", ".opencode"] },
    matchesClient: /^opencode/i,
    name: "OpenCode",
    ownedKeys: ["enabled", "type", "url"],
  },
  antigravity: {
    configFiles: [{ format: "json", path: ".gemini/config/mcp_config.json" }],
    container: "mcpServers",
    entry: (url) => ({ url }),
    install: {
      apps: ["Antigravity.app"],
      dirs: [".gemini/antigravity", ".gemini/config"],
    },
    matchesClient: /^antigravity/i,
    name: "Antigravity",
    ownedKeys: ["url"],
  },
  copilot: {
    configFiles: [{ format: "json", path: ".copilot/mcp-config.json" }],
    container: "mcpServers",
    entry: (url) => ({ tools: ["*"], type: "http", url }),
    install: { bins: ["copilot"], dirs: [".copilot"] },
    matchesClient: /^(?!visual studio code).*copilot/i,
    name: "GitHub Copilot CLI",
    ownedKeys: ["type", "url"],
  },
  vscode: {
    configFiles: [
      {
        format: "jsonc",
        path: "Library/Application Support/Code/User/mcp.json",
      },
    ],
    container: "servers",
    entry: (url) => ({ type: "http", url }),
    fallbackCommand: (url) =>
      `code --add-mcp '${JSON.stringify({ name: ENTRY_NAME, type: "http", url })}'`,
    install: {
      apps: ["Visual Studio Code.app"],
      bins: ["code"],
      dirs: ["Library/Application Support/Code"],
    },
    matchesClient: /^visual studio code/i,
    name: "VS Code",
    ownedKeys: ["type", "url"],
  },
};

export const isAgentId = (value: unknown): value is DesktopAgentId => {
  return typeof value === "string" && Object.hasOwn(AGENT_TARGETS, value);
};

export const entryPath = (target: AgentTarget) => [
  target.container,
  ENTRY_NAME,
];

export const agentFallback = (
  target: AgentTarget,
  url: string
): DesktopAgentFallback => {
  if (target.fallbackCommand) {
    return { kind: "command", text: target.fallbackCommand(url) };
  }

  return {
    container: target.container,
    kind: "snippet",
    text: `"${ENTRY_NAME}": ${JSON.stringify(target.entry(url), null, 2)}`,
  };
};
