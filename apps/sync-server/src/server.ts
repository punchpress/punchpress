import { resolve } from "node:path";
import { parseArgs } from "node:util";
import type { ServerWebSocket } from "bun";
import packageJson from "../package.json";
import { createMcp } from "./mcp";
import { createRooms, SAFE_ID } from "./rooms";
import { createUploads } from "./uploads";

// tldraw `templates/simple-server-example` on Bun.serve:
//   GET /connect/:roomId?sessionId=  WebSocket into the room
//   PUT|GET /uploads/:id             asset bytes
//   POST|GET|DELETE /mcp?room=<id>   MCP (Streamable HTTP) for agents
const { values } = parseArgs({
  options: {
    // Extra browser origins allowed to open room sockets (repeatable).
    "allow-origin": { default: [], multiple: true, type: "string" },
    data: { default: ".sync-data", type: "string" },
    host: { default: "127.0.0.1", type: "string" },
    port: { default: "5858", type: "string" },
  },
});

// Matches the room's 64 MB message cap (design decision 6).
const MAX_MESSAGE_BYTES = 64 * 1024 * 1024;
const CORS = {
  "access-control-allow-headers": "content-type",
  "access-control-allow-methods": "GET, PUT, OPTIONS",
  "access-control-allow-origin": "*",
};

// Any page can open a WebSocket here, so browsers must come from a local
// dev origin or one passed with `--allow-origin`. Non-browser clients send
// no Origin.
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const allowedOrigins = new Set(values["allow-origin"]);
const isAllowedOrigin = (origin: string | null) =>
  origin === null || LOCAL_ORIGIN.test(origin) || allowedOrigins.has(origin);

interface SocketData {
  roomId: string;
  sessionId: string;
}

const dataDir = resolve(values.data);
const rooms = createRooms(dataDir);
const uploads = createUploads(dataDir);
const mcp = createMcp({
  assets: uploads.assetStore(() => publicUrl),
  rooms,
  version: packageJson.version,
});

const server = Bun.serve<SocketData>({
  fetch: async (request, server) => {
    const url = new URL(request.url);
    const [, route, id] = url.pathname.split("/");

    if (route === "connect" && id) {
      const sessionId = url.searchParams.get("sessionId") ?? "";

      if (!(SAFE_ID.test(id) && SAFE_ID.test(sessionId))) {
        return new Response("Invalid room or session id", { status: 400 });
      }

      if (!isAllowedOrigin(request.headers.get("origin"))) {
        return new Response("Origin not allowed", { status: 403 });
      }

      return server.upgrade(request, { data: { roomId: id, sessionId } })
        ? undefined
        : new Response("Expected a WebSocket", { status: 426 });
    }

    if (route === "uploads" && id) {
      if (request.method === "OPTIONS") {
        return new Response(null, { headers: CORS, status: 204 });
      }

      const response = await uploads.handle(request, id);
      for (const [key, value] of Object.entries(CORS))
        response.headers.set(key, value);
      return response;
    }

    if (route === "mcp" && !id) {
      return mcp.handle(request, url.searchParams.get("room"));
    }

    return new Response("Not found", { status: 404 });
  },
  hostname: values.host,
  port: Number(values.port),
  websocket: {
    close: (ws: ServerWebSocket<SocketData>) => {
      rooms.find(ws.data.roomId)?.handleSocketClose(ws.data.sessionId, ws);
    },
    maxPayloadLength: MAX_MESSAGE_BYTES,
    message: (ws: ServerWebSocket<SocketData>, message) => {
      rooms
        .find(ws.data.roomId)
        ?.handleSocketMessage(ws.data.sessionId, message, ws);
    },
    open: (ws: ServerWebSocket<SocketData>) => {
      rooms
        .get(ws.data.roomId)
        .handleSocketConnect({ sessionId: ws.data.sessionId, socket: ws });
    },
  },
});

const publicUrl = `http://${values.host}:${server.port}`;

// Playwright and scripts read this line for the port when started with 0.
console.log(`[sync-server] listening on ${publicUrl} (data: ${dataDir})`);

const shutdown = () => {
  mcp.closeAll();
  rooms.flushAll();
  void server.stop(true);
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
