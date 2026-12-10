import { type Browser, type BrowserContext, chromium } from "playwright-core";
import { addPngMetadata } from "./png-metadata";
import { rasterizeSvg } from "./rasterize-svg";
import { RenderLimitError } from "./render-errors";
import type { RenderRequest, RenderResult } from "./render-request";
import { renderSvg } from "./render-svg";

const MAX_SIDE = 16_384;
const MAX_AREA = 100_000_000;
const DEFAULT_TIMEOUT_MS = 120_000;
const ORIGIN = "https://punch.render";

// Headless shell with software raster and a fixed sRGB profile, so one
// container renders the same bytes every time. `/dev/shm` is 64 MB in Docker.
const CHROMIUM_ARGS = [
  "--disable-dev-shm-usage",
  "--disable-gpu",
  "--force-color-profile=srgb",
];

// One Chromium for many renders (Factory's server); each render gets a fresh
// context. A crashed browser relaunches on the next render.
export const createRenderer = (options: { timeoutMs?: number } = {}) => {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let browser: Promise<Browser> | null = null;

  const getBrowser = () => {
    browser ??= chromium.launch({ args: CHROMIUM_ARGS }).then((launched) => {
      launched.on("disconnected", () => {
        browser = null;
      });
      return launched;
    });

    return browser;
  };

  const render = async (request: RenderRequest): Promise<RenderResult> => {
    const scale = request.scale ?? 1;
    const { height, svg, width } = await renderSvg(request, {
      metadata: request.format === "svg",
    });

    if (request.format === "svg") {
      return {
        bytes: new TextEncoder().encode(svg),
        height,
        mimeType: "image/svg+xml",
        width,
      };
    }

    const pixelWidth = Math.round(width * scale);
    const pixelHeight = Math.round(height * scale);
    assertWithinLimits(pixelWidth, pixelHeight, scale);

    const context = await (await getBrowser()).newContext();

    try {
      const png = await withTimeout(
        rasterizeInPage(context, {
          height: pixelHeight,
          svg,
          width: pixelWidth,
        }),
        timeoutMs
      );

      return {
        bytes: addPngMetadata(png, request.dpi ?? 72 * scale),
        height: pixelHeight,
        mimeType: "image/png",
        width: pixelWidth,
      };
    } finally {
      await context.close().catch(() => undefined);
    }
  };

  const close = async () => {
    const current = browser;
    browser = null;
    await (await current)?.close();
  };

  return { close, render };
};

export const renderDocument = async (request: RenderRequest) => {
  const renderer = createRenderer();

  try {
    return await renderer.render(request);
  } finally {
    await renderer.close();
  }
};

const assertWithinLimits = (width: number, height: number, scale: number) => {
  if (
    width >= 1 &&
    height >= 1 &&
    width <= MAX_SIDE &&
    height <= MAX_SIDE &&
    width * height <= MAX_AREA
  ) {
    return;
  }

  const baseWidth = width / scale;
  const baseHeight = height / scale;
  const maxScale =
    Math.floor(
      Math.min(
        MAX_SIDE / baseWidth,
        MAX_SIDE / baseHeight,
        Math.sqrt(MAX_AREA / (baseWidth * baseHeight))
      ) * 100
    ) / 100;

  throw new RenderLimitError(
    `${width}×${height} pixels is outside the ${MAX_SIDE} px side and ${MAX_AREA / 1_000_000} MP limits. The largest scale that fits is ${maxScale}.`,
    maxScale
  );
};

// The SVG and the PNG cross through routed requests, not CDP arguments, so
// a 40 MB SVG is never JSON-encoded.
const rasterizeInPage = async (
  context: BrowserContext,
  options: { height: number; svg: string; width: number }
) => {
  const page = await context.newPage();
  let output: Buffer | null = null;

  await page.route(`${ORIGIN}/**`, async (route) => {
    const { pathname } = new URL(route.request().url());

    if (pathname === "/") {
      await route.fulfill({
        body: "<!doctype html><meta charset=utf-8>",
        contentType: "text/html",
      });
    } else if (pathname === "/svg") {
      await route.fulfill({ body: options.svg, contentType: "image/svg+xml" });
    } else if (pathname === "/out") {
      output = route.request().postDataBuffer();
      await route.fulfill({ status: 204 });
    } else {
      await route.abort();
    }
  });
  await page.goto(`${ORIGIN}/`);
  await page.addScriptTag({
    content: `window.rasterizeSvg = ${rasterizeSvg.toString()};`,
  });
  await page.evaluate(
    async ({ height, width }) => {
      const svg = await (await fetch("/svg")).text();
      const blob = await (
        window as unknown as { rasterizeSvg: typeof rasterizeSvg }
      ).rasterizeSvg({
        height,
        mimeType: "image/png",
        svg,
        width,
      });
      await fetch("/out", { body: blob, method: "POST" });
    },
    { height: options.height, width: options.width }
  );

  if (!output) {
    throw new Error("The renderer returned no image.");
  }

  return new Uint8Array(output);
};

const withTimeout = <T>(promise: Promise<T>, timeoutMs: number) => {
  let timer: ReturnType<typeof setTimeout>;

  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`Render timed out after ${timeoutMs} ms.`)),
        timeoutMs
      );
    }),
  ]).finally(() => clearTimeout(timer));
};
