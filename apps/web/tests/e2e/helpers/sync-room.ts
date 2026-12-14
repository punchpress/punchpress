import { type ChildProcess, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { expect, type Page } from "@playwright/test";
import { gotoEditor } from "./editor";

const SERVER_ENTRY = new URL(
  "../../../../sync-server/src/server.ts",
  import.meta.url
).pathname;
const LISTENING = /listening on (http:\/\/\S+)/;

// The dev sync server on a free port with a fresh data dir.
export const startSyncServer = async () => {
  const dataDir = mkdtempSync(join(tmpdir(), "pp-sync-"));
  const child: ChildProcess = spawn(
    "bun",
    [SERVER_ENTRY, "--port", "0", "--data", dataDir],
    { stdio: ["ignore", "pipe", "inherit"] }
  );
  const url = await new Promise<string>((resolve, reject) => {
    child.once("exit", (code) =>
      reject(new Error(`sync server exited ${code}`))
    );
    child.stdout?.on("data", (chunk: Buffer) => {
      const match = LISTENING.exec(chunk.toString());
      if (match) {
        resolve(match[1] as string);
      }
    });
  });

  return { stop: () => child.kill("SIGTERM"), url };
};

export const openRoom = async (
  page: Page,
  { name, room, syncUrl }: { name: string; room: string; syncUrl: string }
) => {
  await gotoEditor(
    page,
    `/?room=${room}&sync=${encodeURIComponent(syncUrl)}&name=${name}`
  );
  await expect(page.locator("[data-room-status]")).toHaveCount(0);
};

export const connectAgent = async (syncUrl: string, room: string) => {
  const client = new Client({ name: "Claude", version: "1.0.0" });
  const transport = new StreamableHTTPClientTransport(
    new URL(`${syncUrl}/mcp?room=${room}`)
  );
  await client.connect(transport);

  const edit = async (ops: object[]) => {
    const result = (await client.callTool({
      arguments: { ops },
      name: "edit",
    })) as {
      content: { text: string }[];
      isError?: boolean;
    };
    expect(result.isError, result.content[0]?.text).toBeFalsy();
    return JSON.parse(result.content[0]?.text ?? "null");
  };

  // DELETE ends the MCP session, so the server closes the agent's peer.
  const close = async () => {
    await transport.terminateSession();
    await client.close();
  };

  return { close, edit };
};

export const nodeExists = (page: Page, id: string) =>
  page.evaluate(
    (nodeId) => !!window.__PUNCHPRESS_EDITOR__.nodes.get(nodeId),
    id
  );

// Wide side padding keeps the nodes clear of the docked panels.
export const focusNodes = (page: Page, ids: string[]) =>
  page.evaluate((nodeIds) => {
    window.__PUNCHPRESS_EDITOR__.viewport.scheduleFocus(nodeIds, {
      paddingX: 900,
      paddingY: 300,
    });
  }, ids);

// A person's cursor drifting across the canvas, slow enough to follow.
export const wanderPointer = async (
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number }
) => {
  await page.mouse.move(from.x, from.y);
  await page.mouse.move(to.x, to.y, { steps: 40 });
};

export const captureThemes = async (
  pages: Record<string, Page>,
  dir: string,
  name: string
) => {
  mkdirSync(dir, { recursive: true });

  for (const theme of ["light", "dark"]) {
    for (const [label, page] of Object.entries(pages)) {
      await page.evaluate((isDark) => {
        document.documentElement.classList.toggle("dark", isDark);
      }, theme === "dark");
      await page.screenshot({
        path: join(dir, `${name}-${label}-${theme}.png`),
      });
    }
  }

  for (const page of Object.values(pages)) {
    await page.evaluate(() =>
      document.documentElement.classList.remove("dark")
    );
  }
};
