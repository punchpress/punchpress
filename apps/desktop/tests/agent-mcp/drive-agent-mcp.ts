// Drives a running Punch Press over its MCP endpoint the way an agent does:
// orient, batch-write, look, export, finish. Run with the desktop app open:
//   bun apps/desktop/tests/agent-mcp/drive-agent-mcp.ts [port] [--keep-working] [--out dir]
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const port = Number(process.argv[2] ?? 29_981);
const keepWorking = process.argv.includes("--keep-working");
const outIndex = process.argv.indexOf("--out");
const outDir = outIndex > 0 ? process.argv[outIndex + 1] : null;

const assert = (condition: unknown, message: string) => {
  if (!condition) {
    throw new Error(`FAIL: ${message}`);
  }
  console.log(`ok: ${message}`);
};

const client = new Client({ name: "Codex", version: "1.0.0" });
await client.connect(
  new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`))
);

const call = async (name: string, args: Record<string, unknown> = {}) => {
  const result: any = await client.callTool({ arguments: args, name });
  const text = result.content.find((part) => part.type === "text")?.text;
  if (result.isError) {
    throw new Error(`${name}: ${text}`);
  }
  return { image: result.content.find((part) => part.type === "image"), text };
};

const { tools } = await client.listTools();
assert(
  ["preview_fonts", "duplicate_frame", "edit", "read_document"].every((name) =>
    tools.some((tool) => tool.name === name)
  ),
  `lists design tools (${tools.map((tool) => tool.name).join(", ")})`
);
assert(
  client.getInstructions()?.includes("read_document"),
  "server instructions name the orient call"
);

const before = JSON.parse((await call("read_document")).text);
console.log(`document has ${before.frames.length} frame(s)`);
if (before.frames.some((frame) => frame.id === "agent-front")) {
  await call("edit", { ops: [{ op: "delete", ids: ["agent-front"] }] });
}

const [face] = JSON.parse((await call("list_fonts")).text);
const preview = await call("preview_fonts", {
  text: "PREVIEW",
  fonts: [{ postscriptName: face.postscriptName }],
});
assert(
  preview.image?.mimeType === "image/png" && preview.image.data.length > 1000,
  "font sheet rendered"
);
assert(
  JSON.stringify(JSON.parse((await call("read_document")).text).frames) ===
    JSON.stringify(before.frames.filter((frame) => frame.id !== "agent-front")),
  "preview leaves frames alone"
);

const art = await (
  await fetch("https://picsum.photos/seed/punchpress/900/1080.jpg")
).arrayBuffer();
const dataUrl = `data:image/jpeg;base64,${Buffer.from(art).toString("base64")}`;

const edit = JSON.parse(
  (
    await call("edit", {
      ops: [
        {
          op: "create",
          node: {
            type: "frame",
            id: "agent-front",
            name: "Agent Front",
            background: "#f4efe6",
          },
        },
        {
          op: "place_image",
          id: "agent-art",
          parentId: "agent-front",
          source: { dataUrl },
          x: 450,
          y: 900,
          width: 3600,
          height: 4320,
        },
        {
          op: "create",
          node: {
            type: "shape",
            id: "agent-badge",
            parentId: "agent-front",
            shape: "ellipse",
            width: 1100,
            height: 1100,
            x: 3700,
            y: 950,
            fill: "#e4572e",
          },
        },
        {
          op: "create",
          node: {
            type: "text",
            id: "agent-title",
            parentId: "agent-front",
            text: "MADE BY AN AGENT",
            x: 2250,
            y: 520,
            fontSize: 380,
            fill: "#1d1d1f",
            warp: { kind: "arch", bend: -1.2 },
          },
        },
      ],
    })
  ).text
);
assert(
  edit.created.length === 4,
  `one atomic batch created ${edit.created.join(", ")}`
);

const beforeFailure = (await call("read_nodes", { frame: "agent-front" })).text;
const failed: any = await client.callTool({
  arguments: {
    ops: [
      { op: "update", id: "agent-title", text: "CHANGED" },
      { op: "update", id: "agent-title", fontSize: -5 },
    ],
  },
  name: "edit",
});
assert(
  failed.isError && failed.content[0].text.startsWith("Op 1:"),
  `a bad second op fails the batch (${failed.content[0].text})`
);
assert(
  (await call("read_nodes", { frame: "agent-front" })).text === beforeFailure,
  "and the first op was not applied"
);

const nodes = JSON.parse(
  (await call("read_nodes", { frame: "agent-front" })).text
);
assert(
  nodes[0].children.length === 3,
  "read_nodes returns the frame's three layers"
);
const title = nodes[0].children.find((node) => node.id === "agent-title");
assert(
  title.warp?.kind === "arch" && title.warp.bend === -1.2,
  "the title keeps its arch warp"
);
assert(
  title.bounds.h > title.fontSize,
  `the arch lifts the title's middle (bounds ${title.bounds.w}x${title.bounds.h})`
);

const duplicate = JSON.parse(
  (await call("duplicate_frame", { frame: "agent-front" })).text
);
assert(
  duplicate.idMap["agent-title"] &&
    duplicate.frameId === duplicate.idMap["agent-front"],
  "duplicate_frame maps the title and frame"
);
await call("edit", { ops: [{ op: "delete", ids: [duplicate.frameId] }] });

const shot = await call("get_screenshot", { frame: "agent-front" });
assert(
  shot.image?.mimeType === "image/png" && shot.image.data.length > 1000,
  `get_screenshot returns an inline PNG (${shot.text})`
);

const exported = JSON.parse(
  (
    await call("export_frame", {
      frame: "agent-front",
      to: outDir ?? undefined,
    })
  ).text
);
assert(
  exported.location.endsWith(".png"),
  `export_frame wrote ${exported.location}`
);

if (outDir) {
  await mkdir(outDir, { recursive: true });
  await writeFile(
    path.join(outDir, "agent-screenshot.png"),
    Buffer.from(shot.image.data, "base64")
  );
}

const written = JSON.parse(
  (
    await call("write_comment", {
      target: { nodeId: "agent-title" },
      text: "Is the arch too strong?",
    })
  ).text
);
assert(
  written.number > 0,
  `write_comment pinned thread ${written.number} on the title`
);
const fixedThread = JSON.parse(
  (
    await call("answer_comment", {
      number: written.number,
      reply: "Softened it.",
      status: "fixed",
    })
  ).text
).thread;
assert(
  fixedThread.status === "fixed" && fixedThread.comments.length === 2,
  "answer_comment replies and marks it fixed"
);
const openThreads = JSON.parse(
  (await call("read_comments", { status: "fixed" })).text
);
assert(
  openThreads.some((thread) => thread.number === written.number),
  "read_comments lists the fixed thread"
);

await call("start_working", { nodeIds: ["agent-front"] });
const working = JSON.parse((await call("read_document")).text);
assert(
  working.agentsWorking.some((agent) => agent.name === "Codex"),
  "start_working shows Codex as working"
);

if (!keepWorking) {
  await call("finish_working");
  const done = JSON.parse((await call("read_document")).text);
  assert(done.agentsWorking.length === 0, "finish_working clears presence");
  await client.close();
}

console.log("PASS");
process.exit(0);
