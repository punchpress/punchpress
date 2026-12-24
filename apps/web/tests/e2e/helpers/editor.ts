import { existsSync, readFileSync } from "node:fs";
import { expect, type Locator, type Page } from "@playwright/test";

interface Point {
  x: number;
  y: number;
}

interface Box extends Point {
  height: number;
  width: number;
}

interface EdgeRect {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

type Corner = "ne" | "nw" | "se" | "sw";

interface DragOptions {
  drag?: Point;
}

interface CornerResizeOptions extends DragOptions {
  corner?: Corner;
}

interface EdgeResizeOptions extends DragOptions {
  edge?: "e" | "n" | "s" | "w";
}

interface CornerRotateOptions extends CornerResizeOptions {
  offset?: number;
}

type DumpNode = Awaited<ReturnType<typeof getDebugDump>>["nodes"][number];
type UnionKey<U> = U extends unknown ? keyof U : never;
type UnionValue<U, K> = U extends unknown
  ? K extends keyof U
    ? U[K]
    : undefined
  : never;
type MergedDumpNode = { [K in UnionKey<DumpNode>]: UnionValue<DumpNode, K> };
type NodeSnapshot = NonNullable<Awaited<ReturnType<typeof getNodeSnapshot>>>;
type SelectionSnapshot = Awaited<ReturnType<typeof getSelectionSnapshot>>;

const stepDelayMs = Number(process.env.PUNCHPRESS_E2E_STEP_DELAY_MS || 0);
const TEST_FONT_PATHS = [
  "/System/Library/Fonts/Supplemental/Arial.ttf",
  "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
  "C:\\Windows\\Fonts\\arial.ttf",
];
const TEST_FONT_PATH = TEST_FONT_PATHS.find((candidate) =>
  existsSync(candidate)
);
const TEST_FONT_BYTES = TEST_FONT_PATH ? [...readFileSync(TEST_FONT_PATH)] : [];
const TEST_FONT_DESCRIPTORS = [
  {
    family: "Arial",
    fullName: "Arial",
    id: "arialmt",
    postscriptName: "ArialMT",
    style: "Regular",
  },
  {
    family: "PunchPress Sans",
    fullName: "PunchPress Sans",
    id: "punchpresssans-regular",
    postscriptName: "PunchPressSans-Regular",
    style: "Regular",
  },
];
const HANDLE_ROTATION_DEG_REGEX = /rotate\((-?\d+(?:\.\d+)?)deg\)/;
const POINTER_FAMILY_NAME_REGEX = /^(Pointer \(V\)|Node \(A\))$/;
const NODE_TOOL_ITEM_REGEX = /^Node/;
const getDocumentFixtureContents = (fileName: string) => {
  return readFileSync(
    new URL(`../fixtures/documents/${fileName}`, import.meta.url),
    "utf8"
  );
};

const installLocalFontMocks = (page: Page) => {
  return page.addInitScript(
    ({ fontBytes, fontDescriptors }) => {
      const queryLocalFonts = () => {
        return Promise.resolve(
          fontDescriptors.map((fontDescriptor) => ({
            blob: () =>
              Promise.resolve(
                new Blob([new Uint8Array(fontBytes)], {
                  type: "font/ttf",
                })
              ),
            family: fontDescriptor.family,
            fullName: fontDescriptor.fullName,
            postscriptName: fontDescriptor.postscriptName,
            style: fontDescriptor.style,
          }))
        );
      };

      Object.defineProperty(window, "queryLocalFonts", {
        configurable: true,
        value: queryLocalFonts,
      });
    },
    {
      fontBytes: TEST_FONT_BYTES,
      fontDescriptors: TEST_FONT_DESCRIPTORS,
    }
  );
};

export const gotoEditor = async (page: Page, path = "/") => {
  await installLocalFontMocks(page);
  await page.goto(path);
  const room = new URL(page.url()).searchParams.get("room");
  if (room) {
    await expect(
      page.locator("[data-slot=tab-trigger][aria-current=page]")
    ).toHaveAccessibleName(room);
  } else {
    await page.getByRole("button", { name: "Scratchpad", exact: true }).click();
  }
  await page.evaluate(() => {
    return window.__PUNCHPRESS_EDITOR__?.nodes.fonts.requestLocal();
  });
  await expect(page.getByRole("button", { name: "Text (T)" })).toBeVisible();
};

// Collapses the docked Layers panel to its header, clearing the canvas corner
// it covers for specs that drive the canvas at fixed points.
export const closeLayers = async (page: Page) => {
  await setLayersOpen(page, false);
};

// Layers starts open; specs that collapsed it reopen it here.
export const openLayers = async (page: Page) => {
  await setLayersOpen(page, true);
};

const setLayersOpen = async (page: Page, open: boolean) => {
  const toggle = page
    .locator("[data-layers-panel]")
    .getByRole("button", { exact: true, name: "Layers" });

  if ((await toggle.getAttribute("aria-expanded")) !== String(open)) {
    await toggle.click();
  }

  await expect(page.getByTestId("layers-list")).toHaveCount(open ? 1 : 0);
};

// The Node tool shares a rail button with Pointer; hovering that button opens
// the family's menu.
export const selectNodeTool = async (page: Page) => {
  await page.getByRole("button", { name: POINTER_FAMILY_NAME_REGEX }).hover();
  await page.getByRole("menuitem", { name: NODE_TOOL_ITEM_REGEX }).click();
};

/** For specs asserting exact drag distances that snapping would adjust. */
export const disableSnapping = (page: Page) => {
  return page.evaluate(() => {
    window.__PUNCHPRESS_EDITOR__?.selection.setSnapping(false);
  });
};

export const pauseForUi = async (page: Page, duration = stepDelayMs) => {
  if (duration <= 0) {
    return;
  }

  await page.evaluate(async () => {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await new Promise((resolve) => requestAnimationFrame(resolve));
  });
};

export const getNodeSnapshot = (page: Page, nodeId: string) => {
  return getDebugDump(page).then((dump) => {
    const node = (dump.nodes as MergedDumpNode[]).find(
      (item) => item.id === nodeId
    );

    if (!node) {
      return null;
    }

    return {
      bbox: node.geometry?.bbox || null,
      elementRect: node.elementRect || null,
      fontSize: node.fontSize,
      height: node.height ?? null,
      id: node.id,
      ready: Boolean(node.geometry?.ready),
      rotation: node.rotation ?? 0,
      shape: node.shape ?? null,
      strokeWidth: node.strokeWidth,
      text: node.text,
      tracking: node.tracking,
      width: node.width ?? null,
      x: node.transform?.x ?? 0,
      y: node.transform?.y ?? 0,
    };
  });
};

export const getDebugDump = (page: Page) => {
  return page.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    if (!editor) throw new Error("Cannot inspect a missing editor");
    return editor.getDebugDump();
  });
};

export const getSelectionSnapshot = (page: Page) => {
  return getDebugDump(page).then((dump) => ({
    handles: dump.selection.handleRects,
    selectedNodeIds: dump.selection.ids,
    selectedNodeId: dump.selection.primaryId,
    zoom: dump.viewport.zoom,
  }));
};

export const panViewportBy = (page: Page, delta?: Partial<Point>) => {
  return page.evaluate((nextDelta) => {
    const viewer = window.__PUNCHPRESS_EDITOR__?.viewerRef as
      | { scrollBy: (x: number, y: number) => void }
      | null
      | undefined;

    if (!viewer) {
      return false;
    }

    viewer.scrollBy(nextDelta?.x || 0, nextDelta?.y || 0);
    window.requestAnimationFrame(() => {
      window.__PUNCHPRESS_EDITOR__?.onViewportChange?.();
    });

    return true;
  }, delta);
};

export const getStateSnapshot = (page: Page) => {
  return getDebugDump(page).then((dump) => ({
    activeTool: dump.tool,
    editingNodeId: dump.editing?.nodeId ?? null,
    pathEditingNodeId: dump.editing?.pathNodeId ?? null,
    nodes: (dump.nodes as MergedDumpNode[]).map((node) => ({
      appearance: node.appearance ?? null,
      fill: node.fill,
      fontSize: node.fontSize,
      font: node.font,
      height: node.height ?? null,
      id: node.id,
      rotation: node.rotation ?? 0,
      shape: node.shape ?? null,
      stroke: node.stroke,
      strokeLineCap: node.strokeLineCap,
      strokeLineJoin: node.strokeLineJoin,
      strokeMiterLimit: node.strokeMiterLimit,
      strokeWidth: node.strokeWidth,
      text: node.text,
      tracking: node.tracking,
      type: node.type,
      visible: node.visible,
      warp: node.warp,
      width: node.width ?? null,
      x: node.transform?.x ?? 0,
      y: node.transform?.y ?? 0,
    })),
    selectedNodeIds: dump.selection.ids,
    selectedNodeId: dump.selection.primaryId,
    zoom: dump.viewport.zoom,
  }));
};

export const getLayerRows = async (page: Page) => {
  const list = page.getByTestId("layers-list");
  await expect(list).toBeVisible();
  return list.locator("[data-layer-node-id]:visible").evaluateAll((rows) =>
    rows.map((row) => {
      const id = row.getAttribute("data-layer-node-id");
      const pressed = row.getAttribute("aria-pressed");
      if (!id || (pressed !== "true" && pressed !== "false")) {
        throw new Error("Missing layer identity or selection state");
      }
      return {
        id,
        active: row.getAttribute("aria-current") === "true",
        selected: pressed === "true",
      };
    })
  );
};

export const loadDocument = async (page: Page, contents: string) => {
  await page.evaluate(async (nextContents) => {
    const editor = window.__PUNCHPRESS_EDITOR__;

    if (!editor) throw new Error("Cannot load a document without an editor");

    if (nextContents.trimStart().startsWith("<")) {
      return await editor.document.loadSvg(nextContents);
    }

    return editor.document.load(nextContents);
  }, contents);

  await page.waitForFunction(() => {
    return !window.__PUNCHPRESS_EDITOR__!.pendingViewportFocusFrame;
  });
};

export const resetViewport = (page: Page) => {
  return setViewport(page, { x: 0, y: 0, zoom: 1 });
};

export const setViewport = (page: Page, viewport: Point & { zoom: number }) => {
  return page.evaluate((nextViewport) => {
    return window.__PUNCHPRESS_EDITOR__!.viewport.moveTo(nextViewport);
  }, viewport);
};

export const loadDocumentFixture = async (page: Page, fileName: string) => {
  await loadDocument(page, getDocumentFixtureContents(fileName));
  await resetViewport(page);
};

export const serializeDocument = (page: Page) => {
  return page.evaluate(() => {
    return window.__PUNCHPRESS_EDITOR__!.document.serialize();
  });
};

export const exportDocument = (page: Page) => {
  return page.evaluate(() => {
    return window.__PUNCHPRESS_EDITOR__!.document.export();
  });
};

export const getHandleIconRotationDeg = (handle: Locator) => {
  return handle
    .locator('span[style*="rotate("]')
    .first()
    .evaluate((element, regexSource) => {
      const transform =
        element instanceof HTMLElement ? element.style.transform : "";
      const match = transform.match(new RegExp(regexSource));

      return match ? Number.parseFloat(match[1] || "0") : 0;
    }, HANDLE_ROTATION_DEG_REGEX.source);
};

const getHandleCenter = (handle: Box) => {
  return {
    x: handle.x + handle.width / 2,
    y: handle.y + handle.height / 2,
  };
};

const getSelectionCornerDragPoints = (
  handle: Box,
  corner: Corner,
  drag: Point,
  offset: number
) => {
  const handleCenter = getHandleCenter(handle);
  const start = {
    x: handleCenter.x + (corner.endsWith("e") ? offset : -offset),
    y: handleCenter.y + (corner.startsWith("s") ? offset : -offset),
  };

  return {
    end: {
      x: start.x + drag.x,
      y: start.y + drag.y,
    },
    start,
  };
};

const getCornerOrder = (requestedCorner: Corner) => {
  return ([requestedCorner, "ne", "nw", "se", "sw"] as Corner[]).filter(
    (corner, index, corners) => corners.indexOf(corner) === index
  );
};

const getCornerInwardDrag = (corner: Corner, drag: Point) => {
  return {
    x: corner.endsWith("e") ? -Math.abs(drag.x) : Math.abs(drag.x),
    y: corner.startsWith("s") ? -Math.abs(drag.y) : Math.abs(drag.y),
  };
};

const isPointOnSelectionRotationZone = (page: Page, point: Point) => {
  return page.evaluate(({ x, y }) => {
    return Boolean(
      document
        .elementFromPoint(x, y)
        ?.closest(".canvas-moveable .canvas-rotation-zone")
    );
  }, point);
};

const getVisibleSelectionCornerDragPoints = async (
  page: Page,
  selection: SelectionSnapshot,
  requestedCorner: Corner,
  drag: Point,
  offset: number
) => {
  const cornerOrder = getCornerOrder(requestedCorner);

  for (const corner of cornerOrder) {
    const handle = selection.handles[corner];

    if (!handle) {
      continue;
    }

    const points = getSelectionCornerDragPoints(handle, corner, drag, offset);

    if (await isPointOnSelectionRotationZone(page, points.start)) {
      return points;
    }
  }

  const requestedHandle = selection.handles[requestedCorner];

  if (!requestedHandle) {
    throw new Error(
      `Missing ${requestedCorner} selection handle for corner rotation`
    );
  }

  return getSelectionCornerDragPoints(
    requestedHandle,
    requestedCorner,
    drag,
    offset
  );
};

const dragFromSelectionCorner: (
  page: Page,
  options?: CornerRotateOptions & { release?: boolean }
) => Promise<{ end: Point; start: Point }> = async (
  page,
  { corner = "nw", drag = { x: 120, y: 80 }, offset = 0, release = true } = {}
) => {
  let start: { x: number; y: number } | null = null;
  let end: { x: number; y: number } | null = null;
  const hitRotationZone = await page.evaluate((cornerOrder) => {
    for (const corner of cornerOrder) {
      const zone = document.querySelector(
        `.canvas-moveable .canvas-rotation-zone[data-corner="${corner}"]`
      );
      const box = zone?.getBoundingClientRect();

      if (!box) {
        continue;
      }

      const point = {
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
      };
      const topElement = document.elementFromPoint(point.x, point.y);
      const isHit = topElement === zone;

      if (isHit) {
        return { corner, point };
      }
    }

    return null;
  }, getCornerOrder(corner));

  if (hitRotationZone) {
    const adjustedDrag =
      hitRotationZone.corner === corner
        ? drag
        : getCornerInwardDrag(hitRotationZone.corner, drag);

    start = hitRotationZone.point;
    end = {
      x: start.x + adjustedDrag.x,
      y: start.y + adjustedDrag.y,
    };
  } else {
    const selection = await waitForSelectionHandles(page);
    const points = await getVisibleSelectionCornerDragPoints(
      page,
      selection,
      corner,
      drag,
      offset
    );

    start = points.start;
    end = points.end;
  }

  if (!(start && end)) {
    throw new Error("Missing selection rotation start point");
  }

  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 20 });

  if (release) {
    await page.mouse.up();
  }

  return { end, start };
};

export const resizeSelectionFromCorner = async (
  page: Page,
  options?: CornerResizeOptions
) => {
  const corner = options?.corner || "se";
  const drag = options?.drag || { x: 120, y: 80 };
  const handle = page.locator(
    `.canvas-moveable .moveable-control.moveable-${corner}`
  );

  await expect(handle).toBeVisible();

  const box = await handle.boundingBox();

  if (!box) {
    throw new Error(`Missing ${corner} resize handle`);
  }

  const start = {
    x: box.x + box.width / 2,
    y: box.y + box.height / 2,
  };
  const end = {
    x: start.x + drag.x,
    y: start.y + drag.y,
  };

  await handle.hover();
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 24 });
  await page.mouse.up();
};

export const resizeSelectionFromEdge = async (
  page: Page,
  options?: EdgeResizeOptions
) => {
  const edge = options?.edge || "e";
  const drag = options?.drag || { x: 80, y: 0 };
  const handle = page.locator(`.canvas-moveable [data-edge="${edge}"]`);

  await expect(handle).toBeVisible();

  const box = await handle.boundingBox();

  if (!box) {
    throw new Error(`Missing ${edge} resize edge`);
  }

  const start = {
    x: box.x + box.width / 2,
    y: box.y + box.height / 2,
  };
  const end = {
    x: start.x + drag.x,
    y: start.y + drag.y,
  };

  await handle.hover();
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 24 });
  await page.mouse.up();
};

export const rotateSelectionFromCorner = async (
  page: Page,
  options?: CornerRotateOptions
) => {
  await dragFromSelectionCorner(page, {
    ...options,
    offset: options?.offset ?? 20,
  });
};

export const rotateSelectionFromCornerWithoutRelease = (
  page: Page,
  options?: CornerRotateOptions
) => {
  // Rotation starts just outside the visible corner handle.
  // The corner itself remains the resize affordance.
  return dragFromSelectionCorner(page, {
    ...options,
    offset: options?.offset ?? 20,
    release: false,
  });
};

export const getGroupRotationPreviewRect = async (page: Page) => {
  const locator = page.locator(".canvas-multi-selection");

  if ((await locator.count()) === 0) {
    return null;
  }

  return locator.evaluate((element) => {
    const rect = element.getBoundingClientRect();

    return {
      bottom: rect.bottom,
      height: rect.height,
      left: rect.left,
      right: rect.right,
      top: rect.top,
      width: rect.width,
      x: rect.x,
      y: rect.y,
    };
  });
};

export const getHoverPreviewRect = async (page: Page) => {
  const locator = page.locator(".canvas-hover-preview");

  if ((await locator.count()) === 0) {
    return null;
  }

  return locator.evaluate((element) => {
    const rect = element.getBoundingClientRect();

    return {
      bottom: rect.bottom,
      height: rect.height,
      left: rect.left,
      right: rect.right,
      top: rect.top,
      width: rect.width,
      x: rect.x,
      y: rect.y,
    };
  });
};

export const getSelectionBoxRect = async (page: Page) => {
  const selection = await waitForSelectionHandles(page);
  const { nw, se } = selection.handles as Record<Corner, Box>;

  return {
    bottom: se.y + se.height / 2,
    height: se.y + se.height / 2 - (nw.y + nw.height / 2),
    left: nw.x + nw.width / 2,
    right: se.x + se.width / 2,
    top: nw.y + nw.height / 2,
    width: se.x + se.width / 2 - (nw.x + nw.width / 2),
    x: nw.x + nw.width / 2,
    y: nw.y + nw.height / 2,
  };
};

export const dragLayerBelow = (
  page: Page,
  sourceLabel: string,
  targetLabel: string
) => dragLayer(page, sourceLabel, targetLabel, 0.8);

export const dragLayerOnto = (
  page: Page,
  sourceLabel: string,
  targetLabel: string
) => dragLayer(page, sourceLabel, targetLabel, 0.5);

const dragLayer = async (
  page: Page,
  sourceLabel: string,
  targetLabel: string,
  fraction: number
) => {
  const row = (label: string) =>
    page
      .getByTestId("layers-list")
      .getByRole("button", { name: label, exact: true })
      .locator("xpath=ancestor::*[@data-layer-row-id][1]");
  const sourceBox = await row(sourceLabel).boundingBox();
  const targetBox = await row(targetLabel).boundingBox();
  if (!(sourceBox && targetBox)) {
    throw new Error("Missing layer row bounds for drag move");
  }

  const sourceX = sourceBox.x + Math.min(48, sourceBox.width / 2);
  const sourceY = sourceBox.y + sourceBox.height / 2;
  const targetX = targetBox.x + Math.min(48, targetBox.width / 2);
  const targetY = targetBox.y + targetBox.height * fraction;

  await page.mouse.move(sourceX, sourceY);
  await page.mouse.down();
  await page.mouse.move(sourceX, sourceY + 12, { steps: 4 });
  await page.mouse.move(targetX, targetY, { steps: 10 });
  await page.mouse.up();
};

export const marqueeSelect = async (page: Page, from: Point, to: Point) => {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.up();
};

export const shiftClickLayer = async (page: Page, label: string) => {
  await page.keyboard.down("Shift");
  await page.getByRole("button", { name: label }).first().click();
  await page.keyboard.up("Shift");
};

export const dragNodeBy = async (
  page: Page,
  nodeId: string,
  delta: Partial<Point>,
  options?: { altKey?: boolean }
) => {
  const snapshot = await waitForNodeReady(page, nodeId);
  const rect = snapshot.elementRect;

  if (!rect) {
    throw new Error(`Missing node rect for ${nodeId}`);
  }

  const start = {
    x: rect.x + rect.width / 2,
    y: rect.y + rect.height / 2,
  };
  const end = {
    x: start.x + (delta.x || 0),
    y: start.y + (delta.y || 0),
  };

  if (options?.altKey) {
    await page.keyboard.down("Alt");
  }

  try {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 12 });
    await page.mouse.up();
  } finally {
    if (options?.altKey) {
      await page.keyboard.up("Alt");
    }
  }
};

export const waitForNodeReady = async (page: Page, nodeId: string) => {
  await expect
    .poll(async () => {
      const snapshot = await getNodeSnapshot(page, nodeId);
      if (!(snapshot?.ready && snapshot.elementRect)) {
        return null;
      }

      return snapshot;
    })
    .not.toBeNull();

  return getNodeSnapshot(page, nodeId) as Promise<NodeSnapshot>;
};

export const waitForSelectionHandles = async (page: Page) => {
  await expect
    .poll(async () => {
      const selection = await getSelectionSnapshot(page);
      return Boolean(selection.handles.nw && selection.handles.se);
    })
    .toBe(true);

  return getSelectionSnapshot(page);
};

const scaleViewport = (page: Page, factor: number) =>
  page.evaluate((scale) => {
    const { viewport } = window.__PUNCHPRESS_EDITOR__!;
    viewport.zoomTo(viewport.zoom * scale);
  }, factor);

export const zoomIn = (page: Page, times = 1) =>
  scaleViewport(page, 1.18 ** times);

export const zoomOut = (page: Page, times = 1) =>
  scaleViewport(page, 1.18 ** -times);

export const expectRectShift = (
  beforeRect: Point,
  afterRect: Point,
  delta: Point,
  tolerance = 6
) => {
  expect(Math.abs(afterRect.x - beforeRect.x - delta.x)).toBeLessThanOrEqual(
    tolerance
  );
  expect(Math.abs(afterRect.y - beforeRect.y - delta.y)).toBeLessThanOrEqual(
    tolerance
  );
};

export const expectCoordinateShift = (
  before: Point,
  after: Point,
  delta: Point,
  tolerance = 6
) => {
  expect(Math.abs(after.x - before.x - delta.x)).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(after.y - before.y - delta.y)).toBeLessThanOrEqual(tolerance);
};

export const expectHandleAlignedToNodeCorner = (
  handleRect: Box,
  nodeRect: EdgeRect,
  corner: Corner,
  tolerance = 14
) => {
  const handleCenterX = handleRect.x + handleRect.width / 2;
  const handleCenterY = handleRect.y + handleRect.height / 2;

  const expectedX = corner.endsWith("e") ? nodeRect.right : nodeRect.left;
  const expectedY = corner.startsWith("s") ? nodeRect.bottom : nodeRect.top;

  expect(Math.abs(handleCenterX - expectedX)).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(handleCenterY - expectedY)).toBeLessThanOrEqual(tolerance);
};
