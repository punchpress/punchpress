import { execFileSync } from "node:child_process";
import { mkdirSync, renameSync } from "node:fs";
import { join } from "node:path";
import { type Browser, expect, type Page, test } from "@playwright/test";
import {
  captureThemes,
  connectAgent,
  focusNodes,
  nodeExists,
  openRoom,
  startSyncServer,
  wanderPointer,
} from "./helpers/sync-room";

// Set to save screenshots (and, with PP_SYNC_DEMO=1, the demo video).
const REPORT_DIR = process.env.PP_SYNC_REPORT_DIR;
const ROOM = "demo";
const VIEWPORT = { height: 800, width: 1280 };
const PNG_2x1 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4nGP4z8DwHwyhDAA/2wX7+K0jZQAAAABJRU5ErkJggg==";

test.describe.configure({ mode: "serial" });

let server: Awaited<ReturnType<typeof startSyncServer>>;

test.beforeAll(async () => {
  server = await startSyncServer();
});

test.afterAll(() => {
  server?.stop();
});

const cursorOf = (page: Page, name: string) =>
  page.locator("[data-collaborator-cursor]").filter({ hasText: name });

// Two people and an MCP agent in one room. `pause` slows it down for video.
const runRoomScenario = async (
  ada: Page,
  grace: Page,
  { pause = 0, room = ROOM } = {}
) => {
  const beat = () =>
    pause ? new Promise((resolve) => setTimeout(resolve, pause)) : null;

  await openRoom(ada, { name: "Ada", room, syncUrl: server.url });
  await openRoom(grace, { name: "Grace", room, syncUrl: server.url });

  const adaNode = await ada.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    editor.addShapeNode({ x: -500, y: 400 }, "star");
    return editor.selectedNodeId as string;
  });
  await expect.poll(() => nodeExists(grace, adaNode)).toBe(true);
  await Promise.all([ada, grace].map((page) => focusNodes(page, [adaNode])));
  await beat();

  await wanderPointer(ada, { x: 300, y: 300 }, { x: 640, y: 420 });
  await wanderPointer(grace, { x: 900, y: 600 }, { x: 760, y: 300 });
  await expect(cursorOf(grace, "Ada")).toBeVisible();
  await expect(cursorOf(ada, "Grace")).toBeVisible();
  await beat();

  const agent = await connectAgent(server.url, room);
  await agent.edit([
    {
      node: {
        background: "#fff4e0",
        height: 900,
        id: "poster",
        name: "Poster",
        type: "frame",
        width: 1200,
        x: 0,
        y: 0,
      },
      op: "create",
    },
  ]);
  for (const page of [ada, grace]) {
    await expect.poll(() => nodeExists(page, "poster")).toBe(true);
    await focusNodes(page, ["poster", adaNode]);
  }
  await beat();
  await agent.edit([
    {
      node: {
        fill: "#1d3557",
        fontSize: 160,
        id: "headline",
        parentId: "poster",
        text: "LIVE SYNC",
        type: "text",
        x: 600,
        y: 220,
      },
      op: "create",
    },
  ]);
  await wanderPointer(grace, { x: 600, y: 300 }, { x: 760, y: 300 });
  await beat();
  await agent.edit([
    {
      node: {
        fill: "#e63946",
        height: 360,
        id: "badge",
        parentId: "poster",
        shape: "ellipse",
        type: "shape",
        width: 360,
        x: 900,
        y: 600,
      },
      op: "create",
    },
  ]);
  await beat();
  await wanderPointer(ada, { x: 640, y: 420 }, { x: 520, y: 520 });
  await wanderPointer(grace, { x: 760, y: 300 }, { x: 600, y: 600 });
  await agent.edit([
    { fill: "#2a9d8f", id: "badge", op: "update", x: 800, y: 560 },
  ]);

  for (const page of [ada, grace]) {
    for (const id of ["poster", "headline", "badge"]) {
      await expect.poll(() => nodeExists(page, id)).toBe(true);
    }
    await expect
      .poll(() =>
        page.evaluate(
          () => window.__PUNCHPRESS_EDITOR__.getNode("badge").transform.x
        )
      )
      .toBe(800);
    await expect(cursorOf(page, "Claude")).toBeVisible();
    await expect(page.getByText("Claude is working")).toBeVisible();
  }
  await expect(cursorOf(grace, "Ada")).toBeVisible();
  await expect(cursorOf(ada, "Grace")).toBeVisible();

  return agent;
};

const assetSrcOf = (page: Page, nodeId: string) =>
  page.evaluate((id) => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    return editor.store.get(editor.getNode(id)?.assetId)?.props.src ?? null;
  }, nodeId);

const paintAcross = (page: Page, nodeId: string) =>
  page.evaluate(async (id) => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    const bounds = editor.getNodeWorldBounds(id);
    const y = (bounds.minY + bounds.maxY) / 2;
    editor.select(id);
    editor.setActiveTool("brush");
    editor.setBrushSettings(
      { hardness: 1, opacity: 1, size: 40, spacing: 0 },
      "brush"
    );
    const session = editor.tools
      .get("brush")
      .beginStroke({ point: { x: bounds.minX + 40, y } });
    await session.ready;
    session.update({ point: { x: (bounds.minX + bounds.maxX) / 2, y } });
    await session.complete({ point: { x: bounds.maxX - 40, y } });
    editor.setActiveTool("pointer");
  }, nodeId);

const newPage = async (browser: Browser, videoDir?: string) => {
  const context = await browser.newContext({
    recordVideo: videoDir ? { dir: videoDir, size: VIEWPORT } : undefined,
    viewport: VIEWPORT,
  });
  return context.newPage();
};

test(
  "two people and an MCP agent edit one room",
  { tag: ["@sync"] },
  async ({ browser }) => {
    const ada = await newPage(browser);
    const grace = await newPage(browser);

    const agent = await runRoomScenario(ada, grace);

    if (REPORT_DIR) {
      await captureThemes({ ada, grace }, REPORT_DIR, "room");
    }

    await agent.close();
    await expect(cursorOf(ada, "Claude")).toHaveCount(0);
    await ada.context().close();
    await grace.context().close();
  }
);

test(
  "painted pixels reach the other person at the idle checkpoint",
  { tag: ["@sync"] },
  async ({ browser }) => {
    const ada = await newPage(browser);
    const grace = await newPage(browser);
    await openRoom(ada, { name: "Ada", room: "paint", syncUrl: server.url });
    await openRoom(grace, {
      name: "Grace",
      room: "paint",
      syncUrl: server.url,
    });
    const agent = await connectAgent(server.url, "paint");
    await agent.edit([
      {
        id: "photo",
        op: "place_image",
        source: { dataUrl: PNG_2x1 },
        width: 600,
        x: 0,
        y: 0,
      },
    ]);
    await expect
      .poll(() => assetSrcOf(grace, "photo"))
      .toContain(`${server.url}/uploads/`);
    const uploadedSrc = await assetSrcOf(grace, "photo");

    await paintAcross(ada, "photo");
    await expect
      .poll(() => assetSrcOf(grace, "photo"), { timeout: 8000 })
      .not.toBe(uploadedSrc);
    expect(await assetSrcOf(grace, "photo")).toContain(
      `${server.url}/uploads/`
    );

    await agent.close();
    await ada.context().close();
    await grace.context().close();
  }
);

test("demo video", { tag: ["@sync"] }, async ({ browser }) => {
  test.skip(
    !(process.env.PP_SYNC_DEMO && REPORT_DIR),
    "PP_SYNC_DEMO=1 and PP_SYNC_REPORT_DIR record the demo"
  );
  test.setTimeout(120_000);
  const videoDir = join(REPORT_DIR as string, "video-tmp");
  mkdirSync(videoDir, { recursive: true });
  const ada = await newPage(browser, videoDir);
  const grace = await newPage(browser, videoDir);

  const agent = await runRoomScenario(ada, grace, {
    pause: 1200,
    room: "demo-video",
  });
  await new Promise((resolve) => setTimeout(resolve, 2500));
  await agent.close();

  const videos = [ada, grace].map((page) => page.video());
  await ada.context().close();
  await grace.context().close();
  const [a, b] = await Promise.all(
    videos.map((video) => video?.path() as Promise<string>)
  );
  const outA = join(REPORT_DIR as string, "demo-a.webm");
  const outB = join(REPORT_DIR as string, "demo-b.webm");
  renameSync(a as string, outA);
  renameSync(b as string, outB);
  execFileSync("ffmpeg", [
    "-y",
    "-loglevel",
    "error",
    "-i",
    outA,
    "-i",
    outB,
    "-filter_complex",
    "hstack=inputs=2",
    join(REPORT_DIR as string, "demo.webm"),
  ]);
});
