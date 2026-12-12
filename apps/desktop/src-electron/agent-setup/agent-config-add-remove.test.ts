import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  lstat,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  readlink,
  rm,
  stat,
  symlink,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { DesktopAgentId as AgentId } from "@punchpress/desktop-ipc";
import { type EditAction, editAgentConfig } from "./agent-config-edit";
import { getAgentSetupSnapshot } from "./agent-setup-snapshot";

const URL = "http://127.0.0.1:29981/mcp";

let home: string;
let backupDir: string;

beforeEach(async () => {
  home = await mkdtemp(path.join(os.tmpdir(), "punchpress-agent-setup-"));
  backupDir = path.join(home, "backups");
});

afterEach(async () => {
  await rm(home, { force: true, recursive: true });
});

const put = async (relativePath: string, text: string) => {
  const filePath = path.join(home, relativePath);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, text);
  return filePath;
};

const edit = (agentId: AgentId, action: EditAction) => {
  return editAgentConfig({ action, agentId, backupDir, home, url: URL });
};

const configState = async (agentId: AgentId, clients: string[] = []) => {
  const snapshot = await getAgentSetupSnapshot({ clients, home, url: URL });
  return snapshot.agents.find((agent) => agent.id === agentId)?.config;
};

// Every step of Add then Remove, so one assertion covers the round trip.
const roundTrip = async (agentId: AgentId, file: string, original: string) => {
  const filePath = await put(file, original);
  const stateBefore = await configState(agentId);
  const added = await edit(agentId, "add");
  const textAfterAdd = await readFile(filePath, "utf8");
  const stateAfterAdd = await configState(agentId);
  const removed = await edit(agentId, "remove");
  const textAfterRemove = await readFile(filePath, "utf8");
  const stateAfterRemove = await configState(agentId);

  return {
    added,
    removed,
    stateAfterAdd,
    stateAfterRemove,
    stateBefore,
    textAfterAdd,
    textAfterRemove,
  };
};

// Add inserts exactly `withEntry`; Remove restores the original bytes.
const cleanRoundTrip = (
  original: string,
  withEntry: string
): Awaited<ReturnType<typeof roundTrip>> => ({
  added: { ok: true },
  removed: { ok: true },
  stateAfterAdd: { current: true, kind: "added" },
  stateAfterRemove: { kind: "absent" },
  stateBefore: { kind: "absent" },
  textAfterAdd: withEntry,
  textAfterRemove: original,
});

describe("add and remove Punch Press", () => {
  test("Claude Code keeps other keys and servers in ~/.claude.json, with a private backup", async () => {
    const original = `{
  "numStartups": 12,
  "mcpServers": {
    "other": {
      "type": "stdio",
      "command": "npx",
      "args": ["other-mcp"]
    }
  },
  "projects": {}
}
`;
    expect(await roundTrip("claude-code", ".claude.json", original)).toEqual(
      cleanRoundTrip(
        original,
        `{
  "numStartups": 12,
  "mcpServers": {
    "other": {
      "type": "stdio",
      "command": "npx",
      "args": ["other-mcp"]
    },
    "punchpress": {
      "type": "http",
      "url": "http://127.0.0.1:29981/mcp"
    }
  },
  "projects": {}
}
`
      )
    );

    const backups = (await readdir(backupDir)).sort();
    expect(backups).toHaveLength(2);
    expect(backups.every((name) => name.startsWith("claude-code-"))).toBe(true);
    expect(
      await readFile(path.join(backupDir, backups[0] as string), "utf8")
    ).toBe(original);
    expect(
      (await stat(path.join(backupDir, backups[0] as string))).mode % 0o1000
    ).toBe(0o600);
  });

  test("Codex keeps comments, other tables, subtables, and later keys in config.toml", async () => {
    const original = `# Codex config
model = "gpt-5"

[mcp_servers.figma]
url = "http://127.0.0.1:3845/mcp"

[mcp_servers.figma.env]
TOKEN = "x"

# Docs server below
[mcp_servers.docs]
command = "docs-mcp"

[profiles.fast]
model = "gpt-5-mini"
`;
    expect(await roundTrip("codex", ".codex/config.toml", original)).toEqual(
      cleanRoundTrip(
        original,
        `${original}
[mcp_servers.punchpress]
url = "http://127.0.0.1:29981/mcp"
`
      )
    );
  });

  test("Codex re-add rewrites only the url line and keeps the user's other fields", async () => {
    const filePath = await put(
      ".codex/config.toml",
      `[mcp_servers.punchpress]
url = "http://localhost:1234/mcp" # old port
startup_timeout_sec = 30

[mcp_servers.punchpress.env]
DEBUG = "1"
`
    );

    expect(await configState("codex")).toEqual({
      current: false,
      kind: "added",
    });
    expect(await edit("codex", "add")).toEqual({ ok: true });
    expect(await readFile(filePath, "utf8")).toBe(`[mcp_servers.punchpress]
url = "http://127.0.0.1:29981/mcp"
startup_timeout_sec = 30

[mcp_servers.punchpress.env]
DEBUG = "1"
`);

    expect(await edit("codex", "remove")).toEqual({ ok: true });
    expect(await readFile(filePath, "utf8")).toBe("");
  });

  test("Codex ignores a table header that sits inside a multiline string", async () => {
    const original = `instructions = """
Example config:
[mcp_servers.punchpress]
url = "not-a-real-entry"
"""

[mcp_servers.fake]
url = "http://127.0.0.1:1/mcp"
`;
    expect(await roundTrip("codex", ".codex/config.toml", original)).toEqual(
      cleanRoundTrip(
        original,
        `${original}
[mcp_servers.punchpress]
url = "http://127.0.0.1:29981/mcp"
`
      )
    );
  });

  test("Cursor keeps its other servers in strict mcp.json", async () => {
    const original = `{
  "mcpServers": {
    "linear": { "url": "https://mcp.linear.app/sse" }
  }
}
`;
    expect(await roundTrip("cursor", ".cursor/mcp.json", original)).toEqual(
      cleanRoundTrip(
        original,
        `{
  "mcpServers": {
    "linear": { "url": "https://mcp.linear.app/sse" },
    "punchpress": {
      "url": "http://127.0.0.1:29981/mcp"
    }
  }
}
`
      )
    );
  });

  test("OpenCode keeps comments and trailing commas in opencode.jsonc", async () => {
    const original = `{
  // OpenCode settings
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "local": {
      "type": "local",
      "command": ["bun", "x", "thing"], // inline note
    },
  },
}
`;
    expect(
      await roundTrip("opencode", ".config/opencode/opencode.jsonc", original)
    ).toEqual(
      cleanRoundTrip(
        original,
        `{
  // OpenCode settings
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "local": {
      "type": "local",
      "command": ["bun", "x", "thing"], // inline note
    },
    "punchpress": {
      "enabled": true,
      "type": "remote",
      "url": "http://127.0.0.1:29981/mcp"
    },
  },
}
`
      )
    );
  });

  test("VS Code keeps comments and tab indentation under servers", async () => {
    const original =
      '{\n\t// Global servers\n\t"servers": {\n\t\t"github": {\n\t\t\t"type": "http",\n\t\t\t"url": "https://api.githubcopilot.com/mcp/"\n\t\t}\n\t},\n\t"inputs": []\n}\n';
    expect(
      await roundTrip(
        "vscode",
        "Library/Application Support/Code/User/mcp.json",
        original
      )
    ).toEqual(
      cleanRoundTrip(
        original,
        '{\n\t// Global servers\n\t"servers": {\n\t\t"github": {\n\t\t\t"type": "http",\n\t\t\t"url": "https://api.githubcopilot.com/mcp/"\n\t\t},\n\t\t"punchpress": {\n\t\t\t"type": "http",\n\t\t\t"url": "http://127.0.0.1:29981/mcp"\n\t\t}\n\t},\n\t"inputs": []\n}\n'
      )
    );
  });

  test("Antigravity creates a missing config privately, and Remove leaves an empty container", async () => {
    const filePath = path.join(home, ".gemini/config/mcp_config.json");

    expect(await edit("antigravity", "add")).toEqual({ ok: true });
    expect(await readFile(filePath, "utf8")).toBe(
      '{\n  "mcpServers": {\n    "punchpress": {\n      "url": "http://127.0.0.1:29981/mcp"\n    }\n  }\n}'
    );
    expect((await stat(filePath)).mode % 0o1000).toBe(0o600);

    expect(await edit("antigravity", "remove")).toEqual({ ok: true });
    expect(await readFile(filePath, "utf8")).toBe('{\n  "mcpServers": {}\n}');
  });

  test("Antigravity treats a 0-byte config as empty", async () => {
    const filePath = await put(".gemini/config/mcp_config.json", "");

    expect(await configState("antigravity")).toEqual({ kind: "absent" });
    expect(await edit("antigravity", "add")).toEqual({ ok: true });
    expect(JSON.parse(await readFile(filePath, "utf8"))).toEqual({
      mcpServers: { punchpress: { url: URL } },
    });
  });

  test("a symlinked config stays a symlink and its target gets the entry", async () => {
    const target = await put(
      "dotfiles/claude.json",
      '{\n  "numStartups": 1\n}\n'
    );
    const link = path.join(home, ".claude.json");
    await symlink(target, link);

    expect(await edit("claude-code", "add")).toEqual({ ok: true });
    expect((await lstat(link)).isSymbolicLink()).toBe(true);
    expect(JSON.parse(await readFile(target, "utf8"))).toEqual({
      mcpServers: { punchpress: { type: "http", url: URL } },
      numStartups: 1,
    });
  });
});

describe("refusals leave the file untouched", () => {
  test("invalid strict JSON (a trailing comma) is reported and never written", async () => {
    const original = '{\n  "mcpServers": {},\n}\n';
    const filePath = await put(".cursor/mcp.json", original);

    expect(await configState("cursor")).toEqual({
      kind: "invalid",
      message: "PropertyNameExpected on line 3.",
    });
    expect(await edit("cursor", "add")).toEqual({
      message: "PropertyNameExpected on line 3.",
      ok: false,
    });
    expect(await readFile(filePath, "utf8")).toBe(original);
  });

  test("a duplicated container key is invalid", async () => {
    const original = '{\n  "mcpServers": {},\n  "mcpServers": {}\n}\n';
    const filePath = await put(".claude.json", original);

    expect(await edit("claude-code", "add")).toEqual({
      message: '"mcpServers" appears twice.',
      ok: false,
    });
    expect(await readFile(filePath, "utf8")).toBe(original);
  });

  test("a dangling symlink is unreadable and stays a symlink", async () => {
    const link = path.join(home, ".cursor/mcp.json");
    await mkdir(path.dirname(link), { recursive: true });
    await symlink(path.join(home, "missing/mcp.json"), link);

    const message = `${link} is a symlink to a missing file.`;
    expect(await configState("cursor")).toEqual({
      kind: "unreadable",
      message,
    });
    expect(await edit("cursor", "add")).toEqual({ message, ok: false });
    expect(await readlink(link)).toBe(path.join(home, "missing/mcp.json"));
  });
});

test("live MCP clients are attributed to their agent, others listed apart", async () => {
  const snapshot = await getAgentSetupSnapshot({
    clients: [
      "claude-code",
      "cursor-vscode",
      "Visual Studio Code",
      "claude-ai",
    ],
    home,
    url: URL,
  });
  const connected = Object.fromEntries(
    snapshot.agents.map((agent) => [agent.id, agent.connectedClients])
  );

  expect(connected).toEqual({
    antigravity: [],
    "claude-code": ["claude-code"],
    codex: [],
    copilot: [],
    cursor: ["cursor-vscode"],
    opencode: [],
    vscode: ["Visual Studio Code"],
  });
  expect(snapshot.otherClients).toEqual(["claude-ai"]);
});
