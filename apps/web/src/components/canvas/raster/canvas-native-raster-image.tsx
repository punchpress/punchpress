import type { RasterSampling } from "@punchpress/engine";
import { useLayoutEffect, useMemo, useState } from "react";
import { CanvasRasterPixelGrid } from "./canvas-raster-pixel-grid";
import {
  CanvasRasterViewport,
  useRasterViewport,
} from "./canvas-raster-viewport";

interface CanvasNativeRasterImageProps {
  artworkOpacity?: number;
  baseHeight?: number;
  baseWidth?: number;
  baseX?: number;
  baseY?: number;
  height: number;
  nodeId: string;
  pixelGridProps: {
    baseHeight?: number;
    baseWidth?: number;
    baseX?: number;
    baseY?: number;
    height: number;
    nodeId: string;
    renderRootNodeId?: string;
    surface?: "crop" | "node";
    width: number;
  };
  renderRootNodeId?: string;
  sampling: RasterSampling | null;
  src: string;
  width: number;
}

// WARNING: Keep the foreignObject at x=0 y=0 inside the translated g. Its x/y are rounded before SVG zoom, which shifts pixels when zoomed in (2026-09).
export const CanvasNativeRasterImage = ({
  artworkOpacity = 1,
  baseHeight,
  baseWidth,
  baseX,
  baseY,
  height,
  nodeId,
  pixelGridProps,
  renderRootNodeId,
  sampling,
  src,
  width,
}: CanvasNativeRasterImageProps) => {
  const loadedImage = useNativeImage(src);
  const display = useMemo(
    () => ({
      height: baseHeight ?? height,
      width: baseWidth ?? width,
      x: baseX ?? 0,
      y: baseY ?? 0,
    }),
    [baseHeight, baseWidth, baseX, baseY, height, width]
  );
  const sampleSize = useMemo(
    () =>
      loadedImage
        ? {
            height: loadedImage.image.naturalHeight,
            width: loadedImage.image.naturalWidth,
          }
        : null,
    [loadedImage]
  );
  const { presentation, surfaceRef } = useRasterViewport({
    display,
    layer: pixelGridProps,
    sampling: artworkOpacity > 0 ? sampling : null,
    sampleSize,
  });
  const showsPresentation = artworkOpacity > 0 && loadedImage && presentation;

  return (
    <g
      data-raster-native-sample-height={sampleSize?.height}
      data-raster-native-sample-width={sampleSize?.width}
      data-raster-native-sampling={
        showsPresentation && !presentation.smooth ? "nearest" : undefined
      }
      ref={surfaceRef}
    >
      {showsPresentation ? (
        <g
          transform={`translate(${presentation.bounds.x} ${presentation.bounds.y})`}
        >
          <foreignObject
            data-raster-native-node-id={nodeId}
            data-testid="raster-native-image"
            height={presentation.bounds.height}
            // WARNING: Keep overflow visible on the foreignObject. Its own clipping rounds fractional sizes, and the canvas already clips its bitmap (2026-09).
            overflow="visible"
            pointerEvents="none"
            width={presentation.bounds.width}
            x={0}
            y={0}
          >
            <CanvasRasterViewport
              opacity={artworkOpacity}
              presentation={presentation}
              source={loadedImage.image}
            />
          </foreignObject>
        </g>
      ) : (
        <image
          height={display.height}
          href={src}
          opacity={artworkOpacity}
          pointerEvents="none"
          preserveAspectRatio="none"
          width={display.width}
          x={display.x}
          y={display.y}
        />
      )}
      {sampleSize ? (
        <CanvasRasterPixelGrid
          {...pixelGridProps}
          nodeId={nodeId}
          renderRootNodeId={renderRootNodeId}
          sampleHeight={sampleSize.height}
          sampleWidth={sampleSize.width}
        />
      ) : null}
    </g>
  );
};

const useNativeImage = (src?: string) => {
  const [loadedImage, setLoadedImage] = useState<{
    image: HTMLImageElement;
    src: string;
  } | null>(null);

  useLayoutEffect(() => {
    if (!src) {
      return;
    }

    let active = true;
    const image = new Image();

    image.addEventListener("load", () => {
      if (active && image.naturalWidth > 0 && image.naturalHeight > 0) {
        setLoadedImage({ image, src });
      }
    });
    image.src = src;

    return () => {
      active = false;
    };
  }, [src]);

  return loadedImage?.src === src ? loadedImage : null;
};
