/** A Canvas2D stand-in that records calls; pixel readbacks throw. */
export const createFakeCanvasBrowser = () => {
  const contexts = new Map<object, ReturnType<typeof createFakeContext>>();
  const createdCanvasSizes: Array<{ height: number; width: number }> = [];
  const encodes: string[] = [];
  const hotPathReadbacks: string[] = [];

  const createCanvas = (width: number, height: number) => {
    createdCanvasSizes.push({ height, width });
    const canvas = {
      height,
      width,
      getContext: () => {
        let context = contexts.get(canvas);

        if (!context) {
          context = createFakeContext();
          contexts.set(canvas, context);
        }

        return context;
      },
      toDataURL: () => {
        encodes.push("toDataURL");
        return "";
      },
    };

    return canvas;
  };

  const createFakeContext = () => ({
    arcs: [] as Array<{
      endAngle: number;
      radius: number;
      startAngle: number;
      x: number;
      y: number;
    }>,
    beginPath: () => undefined,
    clip: () => undefined,
    closePath: () => undefined,
    clearRect: () => undefined,
    compositeModes: [] as string[],
    drawImageCalls: [] as unknown[][],
    fillCount: 0,
    fill() {
      this.fillCount += 1;
    },
    fillStyle: "",
    fillRect: () => undefined,
    ellipse: () => undefined,
    createRadialGradient: () => ({
      addColorStop: () => undefined,
    }),
    get globalCompositeOperation() {
      return this.compositeModes.at(-1) || "source-over";
    },
    set globalCompositeOperation(value: string) {
      this.compositeModes.push(value);
    },
    globalAlpha: 1,
    imageSmoothingEnabled: true,
    imageSmoothingQuality: "low" as ImageSmoothingQuality,
    lineTo(x: number, y: number) {
      this.lineToCalls.push({ x, y });
    },
    lineToCalls: [] as Array<{ x: number; y: number }>,
    stroke() {
      this.strokeCount += 1;
    },
    strokeCount: 0,
    arc(
      x: number,
      y: number,
      radius: number,
      startAngle: number,
      endAngle: number
    ) {
      this.arcs.push({ endAngle, radius, startAngle, x, y });
    },
    drawImage(...args: unknown[]) {
      this.drawImageCalls.push(args);
    },
    getImageData() {
      hotPathReadbacks.push("getImageData");
      throw new Error("getImageData must stay off the Raster stroke path");
    },
    moveTo: () => undefined,
    putImageData() {
      hotPathReadbacks.push("putImageData");
      throw new Error("putImageData must stay off the Raster stroke path");
    },
    restore: () => undefined,
    rotate(value: number) {
      this.rotations.push(value);
    },
    rect: () => undefined,
    rotations: [] as number[],
    save: () => undefined,
    scale: () => undefined,
    translate: () => undefined,
  });

  return {
    capabilities: {
      createCanvas,
      decodeImage: async () => ({ decoded: true }),
      encodeCanvas: async (canvas) => canvas.toDataURL("image/png"),
    },
    contexts,
    createdCanvasSizes,
    encodes,
    hotPathReadbacks,
  };
};
