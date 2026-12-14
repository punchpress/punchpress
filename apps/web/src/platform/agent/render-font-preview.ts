import type { FontPreviewRequest } from "@punchpress/agent";
import { encodePng } from "./render-frame-png";

const CELL_WIDTH = 760;
const CELL_HEIGHT = 148;
const PADDING = 24;
const LABEL_HEIGHT = 38;

export const renderFontPreview = ({
  background,
  fill,
  samples,
}: FontPreviewRequest) => {
  const columns = samples.length > 6 ? 2 : 1;
  const canvas = document.createElement("canvas");
  canvas.width = CELL_WIDTH * columns;
  canvas.height = CELL_HEIGHT * Math.ceil(samples.length / columns);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not render font previews.");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = fill;
  for (const [index, sample] of samples.entries()) {
    ctx.save();
    ctx.translate(
      (index % columns) * CELL_WIDTH,
      Math.floor(index / columns) * CELL_HEIGHT
    );
    ctx.font = "600 18px system-ui";
    ctx.globalAlpha = 0.75;
    const width = CELL_WIDTH - 2 * PADDING;
    ctx.fillText(`${index + 1}. ${sample.label}`, PADDING, 27, width);
    ctx.globalAlpha = 1;
    const { geometry } = sample;
    if (geometry) {
      const { bbox, paths } = geometry;
      const height = CELL_HEIGHT - LABEL_HEIGHT;
      const scale = Math.min(
        width / bbox.width,
        (height - 28) / bbox.height,
        1
      );
      ctx.translate(CELL_WIDTH / 2, LABEL_HEIGHT + height / 2);
      ctx.scale(scale, scale);
      ctx.translate(-(bbox.minX + bbox.maxX) / 2, -(bbox.minY + bbox.maxY) / 2);
      for (const { d, layoutMatrix } of paths) {
        if (!d) continue;
        ctx.save();
        if (layoutMatrix)
          ctx.transform(
            layoutMatrix.a,
            layoutMatrix.b,
            layoutMatrix.c,
            layoutMatrix.d,
            layoutMatrix.e,
            layoutMatrix.f
          );
        ctx.fill(new Path2D(d));
        ctx.restore();
      }
    } else {
      ctx.font = "18px system-ui";
      ctx.fillText(
        sample.error?.split(". ")[0] ?? "Unavailable",
        PADDING,
        90,
        width
      );
    }
    ctx.restore();
  }
  return encodePng(canvas);
};
