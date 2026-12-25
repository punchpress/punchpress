// Drives a running Punch Press the way an agent owns one document: create,
// place an image from disk, add live type, save, reopen. Whatever the person
// has open must come out unchanged. Run with the desktop app open:
//   bun apps/desktop/tests/agent-mcp/drive-agent-document.ts <new.design> <image.png> [port]
// Close the new document's tab and run it again with --reopen to check the file.
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const reopening = process.argv.includes("--reopen");
const [file, image, portText] = process.argv
  .slice(2)
  .filter((argument) => argument !== "--reopen")
  .map((argument, index) => (index < 2 ? path.resolve(argument) : argument));
const url = new URL(`http://127.0.0.1:${portText ?? 29_981}/mcp`);

const assert = (condition: unknown, message: string) => {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`ok: ${message}`);
};

const connect = async (name: string) => {
  const client = new Client({ name, version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(url));
  const attempt = async (tool: string, args: Record<string, unknown> = {}) => {
    const result: any = await client.callTool({ arguments: args, name: tool });
    return {
      image: result.content.find((part) => part.type === "image"),
      isError: Boolean(result.isError),
      text: result.content.find((part) => part.type === "text")?.text ?? "",
    };
  };
  const call = async (tool: string, args: Record<string, unknown> = {}) => {
    const { isError, text } = await attempt(tool, args);
    if (isError) throw new Error(`${tool}: ${text}`);
    return JSON.parse(text);
  };
  return { attempt, call, client };
};

const agent = await connect("Claude");
const observer = await connect("Observer");
const readOpenDocument = async () => {
  const document = await observer.attempt("read_document");
  const nodes = await observer.attempt("read_nodes");
  return document.isError ? "home" : document.text + nodes.text;
};

const { tools } = await agent.client.listTools();
assert(
  ["open_document", "save_document"].every((name) =>
    tools.some((tool) => tool.name === name)
  ),
  "the document tools are listed"
);

const openBefore = await readOpenDocument();

if (reopening) {
  const reopened = await agent.call("open_document", { path: file });
  assert(reopened.document.path === file, `reopened ${file}`);
} else {
  assert(!existsSync(file), "the new file does not exist yet");
  const created = await agent.call("open_document", {
    create: true,
    path: file,
  });
  assert(
    created.document.path === file && created.frames.length === 0,
    `created ${file}`
  );
  const again = await observer.attempt("open_document", {
    create: true,
    path: file,
  });
  assert(again.isError, `creating it twice is refused (${again.text})`);

  await agent.call("edit", {
    ops: [
      { op: "create", node: { type: "frame", id: "front", name: "Front" } },
      {
        op: "place_image",
        id: "art",
        parentId: "front",
        source: { path: image },
        x: 1250,
        y: 1800,
        width: 2000,
      },
      {
        op: "create",
        node: {
          type: "text",
          id: "title",
          parentId: "front",
          text: "MADE FROM DISK",
          x: 2250,
          y: 900,
          fontSize: 420,
          fill: "#1d1d1f",
        },
      },
    ],
  });
  const unsaved = await agent.call("read_document");
  assert(unsaved.document.unsaved, "the edits are unsaved");
  const blankSize = statSync(file).size;
  const saved = await agent.call("save_document");
  assert(
    saved.path === file && statSync(file).size > blankSize,
    `saved ${saved.path} (${statSync(file).size} bytes)`
  );
}

const { document } = await agent.call("read_document");
assert(!document.unsaved, "nothing is left unsaved");
const [front] = await agent.call("read_nodes", { frame: "front" });
const art = front.children.find(({ id }) => id === "art");
const title = front.children.find(({ id }) => id === "title");
assert(
  art?.type === "image" && art.width === 2000 && art.x === 1250,
  `the image is in place (${art?.pixelWidth}x${art?.pixelHeight} px)`
);
assert(
  title?.type === "text" && title.text === "MADE FROM DISK",
  "the title is live type"
);
const shot = await agent.attempt("get_screenshot", { frame: "front" });
assert(shot.image, "the frame renders");
await Bun.write(
  `${file}${reopening ? ".reopened" : ""}.png`,
  Buffer.from(shot.image.data, "base64")
);

if (openBefore !== "home") {
  assert(
    (await readOpenDocument()) === openBefore,
    "the person's open document is unchanged"
  );
}

await agent.call("finish_working");
console.log("PASS");
process.exit(0);
