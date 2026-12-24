import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { type IncomingHttpHeaders, request } from "node:http";
import { type AddressInfo, createServer } from "node:net";
import { startMcpServer } from "./mcp-server";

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

const findFreePort = () =>
  new Promise<number>((resolve) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as AddressInfo;
      probe.close(() => resolve(port));
    });
  });

let port = 0;
let isBridgeDown = false;
let mcp: ReturnType<typeof startMcpServer>;

const send = ({
  body = INITIALIZE,
  headers = {},
  path = "/mcp",
}: {
  body?: object;
  headers?: Record<string, string>;
  path?: string;
}) =>
  new Promise<{ body: string; headers: IncomingHttpHeaders; status: number }>(
    (resolve, reject) => {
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
            resolve({
              body: text,
              headers: response.headers,
              status: response.statusCode ?? 0,
            })
          );
        }
      );
      outgoing.on("error", reject);
      outgoing.end(JSON.stringify(body));
    }
  );

beforeAll(async () => {
  port = await findFreePort();
  mcp = startMcpServer({
    bridge: {
      request: () =>
        isBridgeDown
          ? Promise.reject(new Error("No editor window."))
          : Promise.resolve({ instructions: "", tools: [] }),
    } as unknown as Parameters<typeof startMcpServer>[0]["bridge"],
    port,
    version: "0.0.0-test",
  });
  await new Promise((resolve) => mcp.httpServer.once("listening", resolve));
});

afterAll(() => {
  mcp.httpServer.closeAllConnections();
  mcp.httpServer.close();
});

describe("desktop MCP server", () => {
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
    ["a wrong path", 404, { path: "/nope" }],
    ["a browser origin", 403, { headers: { origin: "http://example.test" } }],
    ["an unknown session", 404, { headers: { "mcp-session-id": "gone" } }],
    ["an editor that cannot answer", 503, { isDown: true }],
  ])(
    "the error reply for %s cannot be mistaken for a sign-in challenge",
    async (_, status, options) => {
      isBridgeDown = "isDown" in options;
      const reply = await send(options);
      isBridgeDown = false;

      expect(reply.status).toBe(status);
      expect(JSON.parse(reply.body)).toEqual({
        message: expect.any(String),
        status: expect.any(String),
      });
    }
  );
});
