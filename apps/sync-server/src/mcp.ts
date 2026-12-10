import {
  AGENT_INSTRUCTIONS,
  type AgentHost,
  type AgentIdentity,
  agentToolDefinitions,
  createRoomAgentPeer,
  finishWorking,
  handleToolCall,
  type RoomAgentPeer,
} from "@punchpress/agent";
import type { PunchAssetStore } from "@punchpress/engine";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { type Rooms, SAFE_ID } from "./rooms";

interface Session {
  peer: Promise<RoomAgentPeer & { agent: AgentIdentity }> | null;
  transport: WebStandardStreamableHTTPServerTransport;
}

const notOnServer = async (): Promise<never> => {
  throw new Error("Rendering frames is not available on the sync server yet.");
};

// apps/desktop `mcp-server.ts` over the SDK's web-standard transport: one
// MCP session per connected agent, named by its `initialize` client name.
// Each session is a room agent peer, so its edits reach the room as pushes
// and its cursor as presence.
export const createMcp = ({
  assets,
  rooms,
  version,
}: {
  assets: PunchAssetStore;
  rooms: Rooms;
  version: string;
}) => {
  const sessions = new Map<string, Session>();

  const createSession = async (roomId: string) => {
    const agentId = crypto.randomUUID();
    const server = new Server(
      { name: "punchpress", version },
      { capabilities: { tools: {} }, instructions: AGENT_INSTRUCTIONS }
    );
    const session: Session = {
      peer: null,
      transport: new WebStandardStreamableHTTPServerTransport({
        onsessionclosed: (sessionId) => closeSession(sessionId),
        onsessioninitialized: (sessionId) => {
          sessions.set(sessionId, session);
        },
        sessionIdGenerator: () => agentId,
      }),
    };

    // The peer joins on the first tool call, once the client name is known.
    const getPeer = () => {
      session.peer ??= (async () => {
        const agent = { id: agentId, name: server.getClientVersion()?.name ?? "agent" };
        const peer = createRoomAgentPeer({ agent, assets, room: rooms.get(roomId) });
        await peer.ready;
        return { ...peer, agent };
      })();
      return session.peer;
    };

    server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: agentToolDefinitions }));
    server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const peer = await getPeer();
      const host: AgentHost = {
        exportFrame: notOnServer,
        getSession: () => peer.session,
        renderFrame: notOnServer,
      };
      return handleToolCall(host, peer.agent, {
        args: request.params.arguments ?? {},
        name: request.params.name,
      }) as Promise<{ content: { type: "text"; text: string }[] }>;
    });

    session.transport.onclose = () => closeSession(agentId);
    await server.connect(session.transport);
    return session;
  };

  // Paper's `removeAgent`: a disconnected agent stops shimmering, and the
  // room drops its presence with its session.
  const closeSession = (sessionId: string) => {
    const session = sessions.get(sessionId);

    if (!session) {
      return;
    }

    sessions.delete(sessionId);
    session.peer
      ?.then((peer) => {
        finishWorking(peer.session);
        peer.close();
      })
      .catch(() => undefined);
  };

  return {
    closeAll: () => {
      for (const sessionId of [...sessions.keys()]) {
        closeSession(sessionId);
      }
    },
    handle: async (request: Request, roomId: string | null): Promise<Response> => {
      // Browsers send Origin; MCP clients don't.
      if (request.headers.get("origin")) {
        return Response.json({ message: "MCP clients only.", status: "forbidden" }, { status: 403 });
      }

      const sessionId = request.headers.get("mcp-session-id");
      const existing = sessionId ? sessions.get(sessionId) : undefined;

      if (existing) {
        return existing.transport.handleRequest(withAccept(request));
      }

      if (sessionId || request.method !== "POST") {
        return Response.json({ message: "Unknown session; reconnect.", status: "not_found" }, { status: 404 });
      }

      if (!(roomId && SAFE_ID.test(roomId))) {
        return Response.json({ message: "Connect to /mcp?room=<id>.", status: "bad_request" }, { status: 400 });
      }

      const session = await createSession(roomId);
      return session.transport.handleRequest(withAccept(request));
    },
  };
};

// Some clients omit the Accept header the transport requires.
const withAccept = (request: Request) => {
  const headers = new Headers(request.headers);
  headers.set("accept", "application/json, text/event-stream");
  return new Request(request, { headers });
};
