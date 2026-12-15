import type {
  RasterDab,
  RasterDirtyRegion,
  RasterPoint,
  RasterStrokeContext,
  RasterTarget,
} from "@punchpress/engine";
import type { Canvas2dBrushTipCache } from "./brush-tip-cache";
import { unionRects } from "./canvas2d-raster-patches";

export const clipContextToWritablePolygon = (
  context: CanvasRenderingContext2D,
  target: Readonly<RasterTarget>
) => {
  const polygon = target.writablePolygon;

  if (!polygon?.length) {
    return;
  }

  const scaleX = target.pixelSize.width / target.bounds.width;
  const scaleY = target.pixelSize.height / target.bounds.height;
  const toPixelPoint = (point: Readonly<RasterPoint>) => ({
    x: (point.x - target.bounds.x) * scaleX,
    y: (point.y - target.bounds.y) * scaleY,
  });
  const firstPoint = toPixelPoint(polygon[0]);

  context.beginPath();
  context.moveTo(firstPoint.x, firstPoint.y);
  for (const point of polygon.slice(1)) {
    const pixelPoint = toPixelPoint(point);

    context.lineTo(pixelPoint.x, pixelPoint.y);
  }
  context.closePath();
  context.clip();
};

export const paintDabs = (
  context: CanvasRenderingContext2D,
  dabs: readonly RasterDab[],
  strokeContext: Readonly<RasterStrokeContext>,
  brushTipCache: Canvas2dBrushTipCache
) => {
  if (strokeContext.target.alphaLocked && strokeContext.operation === "erase")
    return;
  const scaleX =
    strokeContext.target.pixelSize.width / strokeContext.target.bounds.width;
  const scaleY =
    strokeContext.target.pixelSize.height / strokeContext.target.bounds.height;
  const writableBounds =
    strokeContext.target.writableBounds || strokeContext.target.bounds;

  context.save();
  if (strokeContext.target.writableBounds) {
    context.beginPath();
    context.rect(
      (writableBounds.x - strokeContext.target.bounds.x) * scaleX,
      (writableBounds.y - strokeContext.target.bounds.y) * scaleY,
      writableBounds.width * scaleX,
      writableBounds.height * scaleY
    );
    context.clip();
  }
  context.globalCompositeOperation =
    strokeContext.operation === "erase"
      ? "destination-out"
      : strokeContext.target.alphaLocked
        ? "source-atop"
        : "source-over";

  if (canUseNativeRoundPath(strokeContext, scaleX, scaleY)) {
    paintNativeRoundPath(context, dabs, strokeContext.target, scaleX);
  } else {
    for (const dab of dabs) {
      stampDab(
        context,
        dab,
        strokeContext.target,
        scaleX,
        scaleY,
        brushTipCache
      );
    }
  }

  context.restore();
};

const canUseNativeRoundPath = (
  strokeContext: Readonly<RasterStrokeContext>,
  scaleX: number,
  scaleY: number
) =>
  Math.abs(scaleX - scaleY) < 1e-9 &&
  strokeContext.settings.tip.kind === "round" &&
  strokeContext.settings.hardness === 1 &&
  strokeContext.settings.flow === 1 &&
  strokeContext.settings.opacity === 1 &&
  strokeContext.settings.roundness === 1 &&
  strokeContext.settings.angle === 0 &&
  strokeContext.settings.angleJitter === 0 &&
  strokeContext.settings.scatter === 0 &&
  strokeContext.settings.sizeJitter === 0 &&
  strokeContext.settings.spacing === 0;

const paintNativeRoundPath = (
  context: CanvasRenderingContext2D,
  dabs: readonly RasterDab[],
  target: Readonly<RasterTarget>,
  scale: number
) => {
  const first = dabs[0];

  context.globalAlpha = first.opacity;
  context.fillStyle = first.color;
  context.strokeStyle = first.color;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.lineWidth = first.size * scale;
  const runs: RasterDab[][] = [];

  for (const dab of dabs) {
    if (runs.length === 0 || dab.startsRun) {
      runs.push([]);
    }
    runs.at(-1)?.push(dab);
  }

  for (const run of runs) {
    const runStart = run[0];
    const x = (runStart.center.x - target.bounds.x) * scale;
    const y = (runStart.center.y - target.bounds.y) * scale;

    context.beginPath();
    if (run.length === 1) {
      context.arc(x, y, runStart.size * scale * 0.5, 0, Math.PI * 2);
      context.fill();
      continue;
    }

    context.moveTo(x, y);
    for (const dab of run.slice(1)) {
      context.lineTo(
        (dab.center.x - target.bounds.x) * scale,
        (dab.center.y - target.bounds.y) * scale
      );
    }
    context.stroke();
  }
};

const stampDab = (
  context: CanvasRenderingContext2D,
  dab: Readonly<RasterDab>,
  target: Readonly<RasterTarget>,
  scaleX: number,
  scaleY: number,
  brushTipCache: Canvas2dBrushTipCache
) => {
  const tip = brushTipCache.get(dab);
  const x = (dab.center.x - target.bounds.x) * scaleX;
  const y = (dab.center.y - target.bounds.y) * scaleY;
  const width = dab.size * scaleX;
  const height = dab.size * dab.roundness * scaleY;

  context.save();
  context.globalAlpha = dab.opacity * dab.flow;
  context.imageSmoothingEnabled = !(
    dab.tip.kind === "sampled" && dab.tip.sampleId === "pixel"
  );
  context.translate(x, y);
  context.rotate((dab.angle * Math.PI) / 180);
  context.scale(width, height);
  context.drawImage(tip, -0.5, -0.5, 1, 1);
  context.restore();
};

export const getDabsDirtyRegion = (
  dabs: readonly RasterDab[],
  target: Readonly<RasterTarget>
) => {
  let region: RasterDirtyRegion | null = null;
  const scaleX = target.pixelSize.width / target.bounds.width;
  const scaleY = target.pixelSize.height / target.bounds.height;
  const writableBounds = target.writableBounds || target.bounds;
  const writableMinX = Math.max(
    0,
    Math.floor((writableBounds.x - target.bounds.x) * scaleX)
  );
  const writableMinY = Math.max(
    0,
    Math.floor((writableBounds.y - target.bounds.y) * scaleY)
  );
  const writableMaxX = Math.min(
    target.pixelSize.width,
    Math.ceil(
      (writableBounds.x + writableBounds.width - target.bounds.x) * scaleX
    )
  );
  const writableMaxY = Math.min(
    target.pixelSize.height,
    Math.ceil(
      (writableBounds.y + writableBounds.height - target.bounds.y) * scaleY
    )
  );

  for (const dab of dabs) {
    const centerX = (dab.center.x - target.bounds.x) * scaleX;
    const centerY = (dab.center.y - target.bounds.y) * scaleY;
    const angle = (dab.angle * Math.PI) / 180;
    const cosine = Math.abs(Math.cos(angle));
    const sine = Math.abs(Math.sin(angle));
    const width = dab.size * scaleX;
    const height = dab.size * dab.roundness * scaleY;
    const radiusX = (cosine * width + sine * height) / 2;
    const radiusY = (sine * width + cosine * height) / 2;
    const minX = Math.max(writableMinX, Math.floor(centerX - radiusX));
    const minY = Math.max(writableMinY, Math.floor(centerY - radiusY));
    const maxX = Math.min(writableMaxX, Math.ceil(centerX + radiusX));
    const maxY = Math.min(writableMaxY, Math.ceil(centerY + radiusY));

    if (maxX <= minX || maxY <= minY) {
      continue;
    }

    region = unionRects(region, {
      height: maxY - minY,
      width: maxX - minX,
      x: minX,
      y: minY,
    });
  }

  return region;
};
