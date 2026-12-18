import { expect, type Page } from "@playwright/test";
import type { ScreenFrame } from "./frame-pixels";
import { decodePng } from "./png";

interface DragPointer {
  phase: "down" | "move" | "up";
  x: number;
  y: number;
}

interface DragFrame extends ScreenFrame {
  index: number;
  pointer: DragPointer;
}

type Drag = (waitForFrame: () => Promise<void>) => Promise<void>;

const MARKER_RED = 137;

export const observeDrag = async <T>(
  page: Page,
  drag: Drag,
  measure: (frame: DragFrame, previous: DragFrame | undefined) => T
) => {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("A drag recording needs a fixed viewport");
  const { frames, events } = await recordDrag(page, drag);
  const results: T[] = [];
  let previous: DragFrame | undefined;
  let sawMotion = false;
  for (const [index, png] of frames.entries()) {
    const image = decodePng(png);
    const eventId = readMarker(image);
    if (eventId === 0 && !previous) continue;
    const pointer = events[eventId - 1];
    if (!pointer) {
      throw new Error(
        `Inconclusive recording. Missing pointer marker in frame ${index}`
      );
    }
    if (
      pointer.phase === "move" &&
      (pointer.x !== events[0].x || pointer.y !== events[0].y)
    ) {
      sawMotion = true;
    }
    const frame = { image, index, pointer, viewport };
    results.push(measure(frame, previous));
    previous = frame;
  }
  if (!sawMotion) {
    throw new Error(
      "Inconclusive recording. No frame shows the pointer moving"
    );
  }
  return results;
};

const recordDrag = async (page: Page, drag: Drag) => {
  const client = await page.context().newCDPSession(page);
  const marker = await page.evaluateHandle(markPointerEvents, MARKER_RED);
  const frames: Buffer[] = [];
  try {
    await page.screenshot();
    client.on("Page.screencastFrame", ({ data, sessionId }) => {
      frames.push(Buffer.from(data, "base64"));
      client
        .send("Page.screencastFrameAck", { sessionId })
        .catch(() => undefined);
    });
    await client.send("Page.startScreencast", {
      everyNthFrame: 1,
      format: "png",
    });
    const waitForFrame = async () => {
      const target = await marker.evaluate(({ events }) => events.length);
      const latestEvent = async () => {
        const last = frames.at(-1);
        const captured = last && readMarker(decodePng(last));
        if (captured !== target)
          await marker.evaluate((probe) => probe.repaint());
        return captured;
      };
      await expect
        .poll(latestEvent, {
          message: `Inconclusive recording. No frame for pointer event ${target}`,
        })
        .toBe(target);
    };
    await drag(waitForFrame);
    const events = await marker.evaluate((probe) => probe.events);
    if (
      events[0]?.phase !== "down" ||
      events.at(-1)?.phase !== "up" ||
      events.slice(1, -1).some((event) => event.phase !== "move")
    ) {
      throw new Error(
        "Inconclusive recording. Expected one complete pointer drag"
      );
    }
    await waitForFrame();
    await client.send("Page.stopScreencast");
    return { events, frames };
  } finally {
    await client.detach();
    await marker.evaluate((probe) => probe.remove());
    await marker.dispose();
  }
};

const readMarker = ({ data }: ScreenFrame["image"]) =>
  data[0] === MARKER_RED ? data.readUInt16BE(1) : -1;

const markPointerEvents = (red: number) => {
  const tag = document.createElement("div");
  tag.style.cssText =
    "position:fixed;top:0;left:0;width:4px;height:4px;pointer-events:none;z-index:2147483647";
  const events: DragPointer[] = [];
  const paint = (id: number) => {
    tag.style.backgroundColor = `rgb(${red}, ${id >> 8}, ${id & 255})`;
  };
  paint(0);
  document.body.append(tag);
  const controller = new AbortController();
  const options = { capture: true, signal: controller.signal };
  const mark = (phase: DragPointer["phase"], event: PointerEvent) => {
    paint(events.push({ phase, x: event.clientX, y: event.clientY }));
  };
  window.addEventListener("pointerdown", (e) => mark("down", e), options);
  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.buttons) mark("move", e);
    },
    options
  );
  window.addEventListener("pointerup", (e) => mark("up", e), options);
  return {
    events,
    repaint: () => {
      tag.style.width = tag.style.width === "4px" ? "3px" : "4px";
    },
    remove: () => {
      controller.abort();
      tag.remove();
    },
  };
};
