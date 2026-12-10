import { expect, test } from "bun:test";
import { createCanvas2dRasterRuntime } from "../../../src/platform/raster/canvas2d-raster-runtime";

const createDecodeCountingRuntime = () => {
  const decoded: string[] = [];
  const context = new Proxy({}, { get: () => () => undefined });
  const runtime = createCanvas2dRasterRuntime({
    createCanvas: (width: number, height: number) =>
      ({ getContext: () => context, height, width }) as never,
    decodeImage: (src: string) => {
      decoded.push(src);
      return Promise.resolve({} as never);
    },
    encodeCanvas: async () => "data:image/png;base64,",
  } as never);
  return { decoded, runtime };
};

const surface = (src: string, x = 0) => ({
  bounds: { height: 100, width: 100, x, y: 0 },
  height: 100,
  id: "raster",
  sourceBounds: { height: 100, width: 100, x, y: 0 },
  src,
  width: 100,
});

test("an adopted checkpoint keeps the resident surface for its new src", async () => {
  const { decoded, runtime } = createDecodeCountingRuntime();
  await runtime.ensureSurface(surface("data:image/png;base64,first"));
  const presentation = runtime.getPresentation("raster");
  const checkpointBounds = { height: 100, width: 100, x: -20, y: 0 };

  runtime.adoptSnapshot?.("raster", {
    bounds: checkpointBounds,
    src: "https://assets.test/checkpoint.png",
  });
  await runtime.ensureSurface(
    surface("https://assets.test/checkpoint.png", -20)
  );

  expect(decoded).toEqual(["data:image/png;base64,first"]);
  expect(runtime.getPresentation("raster")).toBe(presentation);
  expect(
    runtime.getSurfaceGeometry?.("raster", checkpointBounds)?.bounds
  ).toEqual(checkpointBounds);
});

test("a released surface decodes the peer's new src", async () => {
  const { decoded, runtime } = createDecodeCountingRuntime();
  await runtime.ensureSurface(surface("data:image/png;base64,first"));

  runtime.releaseSurface?.("raster");
  expect(runtime.getPresentation("raster")).toBeNull();
  await runtime.ensureSurface(surface("https://assets.test/peer.png"));

  expect(decoded).toEqual([
    "data:image/png;base64,first",
    "https://assets.test/peer.png",
  ]);
  expect(runtime.getPresentation("raster")).not.toBeNull();
});
