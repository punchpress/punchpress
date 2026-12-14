import type { FrameImageRequest } from "@punchpress/agent";
import type { Editor } from "@punchpress/engine";

export const renderFramePng = async (
  editor: Editor,
  { background, frameId, region, scale }: FrameImageRequest
) => {
  const frame = editor.nodes.get(frameId);
  const svg = await editor.document.exportSelectedArtboardSvg(frameId, {
    background,
    metadata: false,
  });

  if (!(frame?.type === "artboard" && svg)) {
    throw new Error(`Could not render frame ${frameId}.`);
  }

  const box = region ?? {
    height: frame.height,
    width: frame.width,
    x: 0,
    y: 0,
  };
  const width = Math.max(1, Math.round(box.width * scale));
  const height = Math.max(1, Math.round(box.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Could not create 2D rendering context.");
  }
  const image = await loadSvgImage(svg);

  context.drawImage(
    image,
    -box.x * scale,
    -box.y * scale,
    frame.width * scale,
    frame.height * scale
  );

  return { height, png: await encodePng(canvas), width };
};

export const encodePng = async (canvas: HTMLCanvasElement) => {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) =>
        result ? resolve(result) : reject(new Error("Could not encode PNG.")),
      "image/png"
    );
  });

  return new Uint8Array(await blob.arrayBuffer());
};

const loadSvgImage = async (svg: string) => {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const image = new Image();

  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () =>
        reject(new Error("Could not render the frame SVG."));
      image.src = url;
    });
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
};
