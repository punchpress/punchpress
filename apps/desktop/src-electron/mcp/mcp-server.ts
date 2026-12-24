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
import type { DesktopAgentConfig } from "@punchpress/desktop-ipc";
import type { AgentToolBridge } from "./agent-tool-bridge.js";

export const DEFAULT_MCP_PORT = 29_981;
const MCP_PATH = "/mcp";

export const mcpServerUrl = (port: number) =>
  `http://127.0.0.1:${port}${MCP_PATH}`;

const PROGRESS_INTERVAL_MS = 10_000;

interface Session {
  agent: { id: string; name: string };
  server: Server;
  transport: StreamableHTTPServerTransport;
}

// WARNING: Many MCP clients give up after 60 s without progress, sooner than a slow image tool finishes (2026-12).
const reportProgress = (
  progressToken: string | number | undefined,
  send: (notification: {
    method: "notifications/progress";
    params: { progress: number; progressToken: string | number };
  }) => Promise<void>
) => {
  if (progressToken === undefined) return () => undefined;
  let progress = 0;
  const timer = setInterval(() => {
    progress += 1;
    send({
      method: "notifications/progress",
      params: { progress, progressToken },
    }).catch(() => clearInterval(timer));
  }, PROGRESS_INTERVAL_MS);
  return () => clearInterval(timer);
};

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
    const config = (await bridge.request({
      kind: "config",
    })) as DesktopAgentConfig;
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
      tools: config.tools.map(({ timeoutMs: _timeoutMs, ...tool }) => tool),
    }));
    server.setRequestHandler(CallToolRequestSchema, async (request, extra) => {
      const { _meta, arguments: args = {}, name } = request.params;
      const stopProgress = reportProgress(
        _meta?.progressToken,
        extra.sendNotification
      );
      try {
        return (await bridge.request(
          { agent, args, kind: "call", name },
          {
            signal: extra.signal,
            timeoutMs: config.tools.find((tool) => tool.name === name)
              ?.timeoutMs,
          }
        )) as { content: unknown[] };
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
      } finally {
        stopProgress();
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

  const closeSession = (sessionId: string) => {
    const session = sessions.get(sessionId);

    if (!session) {
      return;
    }

    sessions.delete(sessionId);
    onClientsChange?.();
    bridge
      .request({ agent: session.agent, kind: "session-closed" })
      .catch((error) => {
        console.warn(
          "[mcp] failed to notify renderer of closed session",
          error
        );
      });
  };

  const handle = async (request: IncomingMessage, response: ServerResponse) => {
    // WARNING: Don't send { error, error_description } bodies. Claude Code reads that shape as a sign-in challenge (2026-12).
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

    if (request.url?.split("?")[0] !== MCP_PATH) {
      reply(404, {
        message: `The MCP endpoint is ${MCP_PATH}.`,
        status: "not_found",
      });
      return;
    }

    // WARNING: Security check, don't loosen it. Browsers send Origin and MCP clients don't; the Host check blocks DNS rebinding (2026-12).
    if (
      request.method === "OPTIONS" ||
      request.headers.origin ||
      !allowedHosts.has(request.headers.host ?? "")
    ) {
      reply(403, { message: "Local MCP clients only.", status: "forbidden" });
      return;
    }

    // WARNING: Some MCP clients omit the Accept header, and the SDK answers those with a 406 unless we set it here (2026-12).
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

  const listClients = () =>
    [...sessions.values()].flatMap(
      ({ server }) => server.getClientVersion()?.name ?? []
    );

  return { httpServer, listClients };
};
