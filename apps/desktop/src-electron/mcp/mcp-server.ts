import { randomUUID } from "node:crypto";
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import type { AgentToolBridge } from "./agent-tool-bridge.js";

export const DEFAULT_MCP_PORT = 29_981;
const MCP_PATH = "/mcp";

export const mcpServerUrl = (port: number) =>
  `http://127.0.0.1:${port}${MCP_PATH}`;

interface ServerConfig {
  instructions: string;
  tools: {
    name: string;
    description: string;
    inputSchema: { type: "object" };
  }[];
}

interface Session {
  agent: { id: string; name: string };
  server: Server;
  transport: StreamableHTTPServerTransport;
}

// Paper `paper-mcp-server.ts` on `node:http` + the SDK transport instead of
// Hono: one route needs no framework. Localhost only, browsers refused,
// one MCP session per connected agent.
export const startMcpServer = ({
  bridge,
  onClientsChange,
  port,
  version,
}: {
  bridge: AgentToolBridge;
  onClientsChange?: () => void;
  port: number;
  version: string;
}) => {
  const sessions = new Map<string, Session>();
  const allowedHosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);

  const createSession = async () => {
    const config = (await bridge.request({ kind: "config" })) as ServerConfig;
    const agent = { id: randomUUID(), name: "agent" };
    const server = new Server(
      { name: "punchpress", version },
      { capabilities: { tools: {} }, instructions: config.instructions }
    );

    server.oninitialized = () => {
      agent.name = server.getClientVersion()?.name ?? "agent";
      onClientsChange?.();
    };
    server.setRequestHandler(ListToolsRequestSchema, () => ({
      tools: config.tools,
    }));
    server.setRequestHandler(CallToolRequestSchema, async (request) => {
      try {
        return (await bridge.request({
          agent,
          args: request.params.arguments ?? {},
          kind: "call",
          name: request.params.name,
        })) as { content: unknown[] };
      } catch (error) {
        return {
          content: [
            {
              text: error instanceof Error ? error.message : String(error),
              type: "text",
            },
          ],
          isError: true,
        };
      }
    });

    const transport = new StreamableHTTPServerTransport({
      onsessionclosed: (sessionId) => closeSession(sessionId),
      onsessioninitialized: (sessionId) => {
        sessions.set(sessionId, { agent, server, transport });
      },
      sessionIdGenerator: () => agent.id,
    });
    transport.onclose = () => closeSession(agent.id);
    await server.connect(transport);
    return transport;
  };

  // Paper's `removeAgent`: a disconnected agent stops shimmering.
  const closeSession = (sessionId: string) => {
    const session = sessions.get(sessionId);

    if (!session) {
      return;
    }

    sessions.delete(sessionId);
    onClientsChange?.();
    bridge
      .request({ agent: session.agent, kind: "session-closed" })
      .catch(() => undefined);
  };

  const handle = async (request: IncomingMessage, response: ServerResponse) => {
    const reply = (status: number, body?: object) => {
      if (response.headersSent) {
        response.end();
        return;
      }
      response.writeHead(
        status,
        body ? { "content-type": "application/json" } : undefined
      );
      response.end(body ? JSON.stringify(body) : undefined);
    };

    // No OAuth-shaped bodies: Claude Code reads them as an auth challenge.
    if (request.url?.split("?")[0] !== MCP_PATH) {
      reply(404, {
        message: `The MCP endpoint is ${MCP_PATH}.`,
        status: "not_found",
      });
      return;
    }

    // Browsers send Origin; MCP clients don't. Host blocks DNS rebinding.
    if (
      request.method === "OPTIONS" ||
      request.headers.origin ||
      !allowedHosts.has(request.headers.host ?? "")
    ) {
      reply(403, { message: "Local MCP clients only.", status: "forbidden" });
      return;
    }

    // Some clients omit the Accept header the transport requires.
    request.headers.accept = "application/json, text/event-stream";

    const sessionId = request.headers["mcp-session-id"];
    const session =
      typeof sessionId === "string" ? sessions.get(sessionId) : undefined;

    if (session) {
      await session.transport.handleRequest(request, response);
      return;
    }

    if (sessionId || request.method !== "POST") {
      reply(404, {
        message: "Unknown session; reconnect.",
        status: "not_found",
      });
      return;
    }

    try {
      const transport = await createSession();
      await transport.handleRequest(request, response);
    } catch (error) {
      reply(503, {
        message: error instanceof Error ? error.message : String(error),
        status: "unavailable",
      });
    }
  };

  const httpServer = createServer((request, response) => {
    handle(request, response).catch((error) => {
      console.error("[mcp] request failed", error);
      if (!response.headersSent) {
        response.writeHead(500).end();
      }
    });
  });

  httpServer.on("error", (error: NodeJS.ErrnoException) => {
    console.warn(
      error.code === "EADDRINUSE"
        ? `[mcp] Port ${port} is in use; is another Punch Press running? Agents cannot connect to this one.`
        : `[mcp] ${error.message}`
    );
  });

  httpServer.listen(port, "127.0.0.1", () => {
    console.log(`[mcp] Punch Press MCP server on ${mcpServerUrl(port)}`);
  });

  // clientInfo names of sessions that finished the initialize handshake.
  const listClients = () =>
    [...sessions.values()].flatMap(
      ({ server }) => server.getClientVersion()?.name ?? []
    );

  return { httpServer, listClients };
};
