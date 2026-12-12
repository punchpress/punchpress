// Bridges Claude Desktop's stdio transport to the Punch Press HTTP endpoint.
// Dependency-free so the bundle is two files.
const { createInterface } = require("node:readline");

const url = process.env.PUNCHPRESS_MCP_URL || "http://127.0.0.1:29981/mcp";
let sessionId = null;
let queue = Promise.resolve();

const write = (message) => process.stdout.write(`${JSON.stringify(message)}\n`);

const replyError = (message, text) => {
  if (message.id !== undefined) {
    write({
      error: { code: -32_000, message: text },
      id: message.id,
      jsonrpc: "2.0",
    });
  }
};

const readSse = (body) => {
  const messages = [];
  for (const event of body.split(/\r?\n\r?\n/)) {
    const data = event
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart())
      .join("\n");
    if (data) {
      messages.push(JSON.parse(data));
    }
  }
  return messages;
};

const forward = async (message) => {
  const headers = {
    accept: "application/json, text/event-stream",
    "content-type": "application/json",
  };
  if (sessionId) {
    headers["mcp-session-id"] = sessionId;
  }
  let response;
  try {
    response = await fetch(url, {
      body: JSON.stringify(message),
      headers,
      method: "POST",
    });
  } catch {
    replyError(
      message,
      "Punch Press isn't running. Open Punch Press and try again."
    );
    return;
  }
  if (response.status === 404 && sessionId) {
    // Punch Press restarted; its sessions are gone.
    sessionId = null;
    replyError(message, "Punch Press restarted. Reconnect the extension.");
    return;
  }
  sessionId = response.headers.get("mcp-session-id") ?? sessionId;
  const body = await response.text();
  if (!body) {
    return;
  }
  const type = response.headers.get("content-type") ?? "";
  const messages = type.includes("text/event-stream")
    ? readSse(body)
    : [JSON.parse(body)];
  for (const reply of messages.flat()) {
    write(reply);
  }
};

createInterface({ input: process.stdin }).on("line", (line) => {
  if (!line.trim()) {
    return;
  }
  const message = JSON.parse(line);
  queue = queue
    .then(() => forward(message))
    .catch((error) => replyError(message, String(error)));
});

process.stdin.on("end", () => {
  void queue.then(async () => {
    if (!sessionId) {
      return;
    }
    try {
      await fetch(url, {
        headers: { "mcp-session-id": sessionId },
        method: "DELETE",
      });
    } catch (error) {
      process.stderr.write(
        `[mcp-bridge] failed to close session: ${String(error)}\n`
      );
    }
  });
});
