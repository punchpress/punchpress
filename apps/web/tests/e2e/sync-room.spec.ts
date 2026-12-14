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

const runRoomScenario = async (
  ada: Page,
  grace: Page,
  { room = ROOM } = {}
) => {
  await openRoom(ada, { name: "Ada", room, syncUrl: server.url });
  await openRoom(grace, { name: "Grace", room, syncUrl: server.url });

  const adaNode = await ada.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    editor.nodes.addShape({ x: -500, y: 400 }, "star");
    return editor.selection.id as string;
  });
  await expect.poll(() => nodeExists(grace, adaNode)).toBe(true);
  await Promise.all([ada, grace].map((page) => focusNodes(page, [adaNode])));

  await wanderPointer(ada, { x: 300, y: 300 }, { x: 640, y: 420 });
  await wanderPointer(grace, { x: 900, y: 600 }, { x: 760, y: 300 });
  await expect(cursorOf(grace, "Ada")).toBeVisible();
  await expect(cursorOf(ada, "Grace")).toBeVisible();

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
          () => window.__PUNCHPRESS_EDITOR__.nodes.get("badge").transform.x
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

const sampleHalo = (page: Page) =>
  page
    .locator('[data-agent-working="poster"] canvas')
    .first()
    .evaluate(async (edge: HTMLCanvasElement) => {
      const context = edge.getContext("2d");
      if (!context) throw new Error("Missing agent halo");
      const read = () =>
        context.getImageData(0, 0, edge.width, edge.height).data;
      const before = read();
      for (let i = 0; i < 6; i++) {
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve())
        );
      }
      const after = read();
      return {
        painted: after.some((value, i) => i % 4 === 3 && value > 0),
        changed: after.some((value, i) => value !== before[i]),
      };
    });

const assetSrcOf = (page: Page, nodeId: string) =>
  page.evaluate((id) => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    return editor.store.get(editor.nodes.get(id)?.assetId)?.props.src ?? null;
  }, nodeId);

const paintAcross = (page: Page, nodeId: string) =>
  page.evaluate(async (id) => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    const bounds = editor.nodes.getWorldBounds(id);
    const y = (bounds.minY + bounds.maxY) / 2;
    editor.selection.select(id);
    editor.tools.setActive("brush");
    editor.tools.setBrushSettings(
      { hardness: 1, opacity: 1, size: 40, spacing: 0 },
      "brush"
    );
    const session = editor.tools
      .get("brush")
      .beginStroke({ point: { x: bounds.minX + 40, y } });
    await session.ready;
    session.update({ point: { x: (bounds.minX + bounds.maxX) / 2, y } });
    await session.complete({ point: { x: bounds.maxX - 40, y } });
    editor.tools.setActive("pointer");
  }, nodeId);

const newPage = async (browser: Browser) => {
  const context = await browser.newContext({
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

    await expect
      .poll(() => sampleHalo(ada))
      .toEqual({ painted: true, changed: true });
    await grace.emulateMedia({ reducedMotion: "reduce" });
    await expect
      .poll(() => sampleHalo(grace))
      .toEqual({ painted: true, changed: false });
    await agent.close();
    await expect(ada.locator('[data-agent-working="poster"]')).toHaveCount(0);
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
