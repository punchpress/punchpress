import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { type IncomingHttpHeaders, request } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const SERVER = resolve(
  import.meta.dir,
  "../../../../sync-server/src/server.ts"
);
const LISTENING = /listening on http:\/\/127\.0\.0\.1:(\d+)/;
const INITIALIZE = {
  id: 1,
  jsonrpc: "2.0",
  method: "initialize",
  params: {
    capabilities: {},
    clientInfo: { name: "bare-client", version: "1" },
    protocolVersion: "2025-06-18",
  },
};
const LIST_TOOLS = { id: 2, jsonrpc: "2.0", method: "tools/list" };

let port = 0;
let dataDir = "";
let server: ReturnType<typeof spawnServer>;

const spawnServer = (data: string) =>
  Bun.spawn([process.execPath, SERVER, "--port", "0", "--data", data], {
    stderr: "inherit",
    stdout: "pipe",
  });

const send = ({
  body = INITIALIZE,
  headers = {},
  path = "/mcp?room=test-room",
}: {
  body?: object;
  headers?: Record<string, string>;
  path?: string;
}) =>
  new Promise<{ body: string; headers: IncomingHttpHeaders; status: number }>(
    (done, fail) => {
      const outgoing = request(
        {
          headers: { "content-type": "application/json", ...headers },
          host: "127.0.0.1",
          method: "POST",
          path,
          port,
        },
        (response) => {
          let text = "";
          response.setEncoding("utf8");
          response.on("data", (chunk) => {
            text += chunk;
          });
          response.on("end", () =>
            done({
              body: text,
              headers: response.headers,
              status: response.statusCode ?? 0,
            })
          );
        }
      );
      outgoing.on("error", fail);
      outgoing.end(JSON.stringify(body));
    }
  );

beforeAll(async () => {
  dataDir = await mkdtemp(join(tmpdir(), "punchpress-sync-mcp-"));
  server = spawnServer(dataDir);
  let output = "";

  for await (const chunk of server.stdout) {
    output += new TextDecoder().decode(chunk);
    const match = output.match(LISTENING);
    if (match) {
      port = Number(match[1]);
      break;
    }
  }
});

afterAll(async () => {
  server.kill();
  await server.exited;
  await rm(dataDir, { force: true, recursive: true });
});

describe("sync server MCP endpoint", () => {
  test.each([
    ["no Accept header", {}],
    ["Accept: application/json only", { accept: "application/json" }],
  ])("serves a client that sends %s", async (_, accept) => {
    const opened = await send({ headers: accept });
    expect(opened.status).toBe(200);
    expect(opened.body).toContain('"serverInfo"');

    const listed = await send({
      body: LIST_TOOLS,
      headers: {
        ...accept,
        "mcp-session-id": String(opened.headers["mcp-session-id"]),
      },
    });
    expect(listed.status).toBe(200);
    expect(listed.body).toContain('"tools"');
  });

  test.each([
    ["a browser origin", 403, { headers: { origin: "http://example.test" } }],
    ["an unknown session", 404, { headers: { "mcp-session-id": "gone" } }],
    ["a missing room", 400, { path: "/mcp" }],
  ])(
    "the error reply for %s cannot be mistaken for a sign-in challenge",
    async (_, status, options) => {
      const reply = await send(options);

      expect(reply.status).toBe(status);
      expect(JSON.parse(reply.body)).toEqual({
        message: expect.any(String),
        status: expect.any(String),
      });
    }
  );
});
