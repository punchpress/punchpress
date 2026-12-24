import type {
  RasterPresentationListener,
  RasterSampling,
} from "@punchpress/engine";
import { useCallback, useId, useMemo, useRef } from "react";
import { useCanvasSession } from "@/editor-react/use-canvas-session";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorSurfaceValue } from "../../../editor-react/use-editor-surface-value";
import { useResidentRasterSurface } from "../../../editor-react/use-resident-raster-surface";
import { getCanvas2dRasterDisplay } from "../../../platform/raster/canvas2d-raster-display";
import { CanvasNativeRasterImage } from "./canvas-native-raster-image";
import { CanvasRasterPixelGrid } from "./canvas-raster-pixel-grid";
import { getRestingRasterViewport } from "./canvas-raster-presentation";
import {
  CanvasRasterViewport,
  useRasterViewport,
} from "./canvas-raster-viewport";
import { useCachedRasterSampling } from "./use-cached-raster-sampling";

export interface CanvasRasterImageProps {
  baseHeight?: number;
  baseWidth?: number;
  baseX?: number;
  baseY?: number;
  height: number;
  nodeId: string;
  opacity?: number;
  pixelGridSurface?: "crop" | "node";
  renderRootNodeId?: string;
  src: string;
  transform?: string;
  width: number;
}

interface RasterPixelGridBaseProps {
  baseHeight?: number;
  baseWidth?: number;
  baseX?: number;
  baseY?: number;
  height: number;
  nodeId: string;
  renderRootNodeId: string;
  surface?: "crop" | "node";
  width: number;
}

interface RasterCanvasProps {
  artworkOpacity?: number;
  canvas: HTMLCanvasElement;
  height: number;
  pixelGridProps: RasterPixelGridBaseProps;
  sampling: RasterSampling | null;
  subscribeToSource: (listener: RasterPresentationListener) => () => void;
  testId: string;
  width: number;
  x: number;
  y: number;
}

export const CanvasRasterImage = (props: CanvasRasterImageProps) => {
  const editor = useEditor();
  const activeClipId = useId();
  const residentSurface = useResidentRasterSurface(props);
  const activePresentationViewport = useEditorSurfaceValue(
    (activeEditor) =>
      activeEditor.pixelSelection.edit.viewport(props.nodeId) ??
      activeEditor.rasterStrokeRuntime.getActivePresentationViewport(
        props.nodeId
      )
  );
  const sourceBounds = {
    height: props.baseHeight ?? props.height,
    width: props.baseWidth ?? props.width,
    x: props.baseX ?? 0,
    y: props.baseY ?? 0,
  };
  const display = residentSurface
    ? getCanvas2dRasterDisplay(residentSurface, sourceBounds)
    : sourceBounds;
  const visibleViewport =
    activePresentationViewport?.bounds ??
    getRestingRasterViewport(editor, props, sourceBounds, display);
  const visibleClipBounds = activePresentationViewport?.clipBounds ?? [
    visibleViewport,
  ];
  const sampleHeight =
    residentSurface?.canvas.height ?? Math.max(1, Math.round(display.height));
  const sampleWidth =
    residentSurface?.canvas.width ?? Math.max(1, Math.round(display.width));
  const sampling = useCachedRasterSampling({
    displayedHeight: display.height,
    displayedWidth: display.width,
    nodeId: props.nodeId,
    renderRootNodeId: props.renderRootNodeId ?? props.nodeId,
    sampleHeight,
    sampleWidth,
  });
  const pixelGridProps = {
    baseHeight: props.baseHeight,
    baseWidth: props.baseWidth,
    baseX: props.baseX,
    baseY: props.baseY,
    height: props.height,
    nodeId: props.nodeId,
    renderRootNodeId: props.renderRootNodeId ?? props.nodeId,
    surface: props.pixelGridSurface,
    width: props.width,
  };
  const subscribeToResidentSource = useCallback(
    (listener: RasterPresentationListener) =>
      editor.rasterSurface?.subscribePresentation?.(props.nodeId, listener) ??
      (() => undefined),
    [editor, props.nodeId]
  );

  return (
    <g
      data-raster-node-id={props.nodeId}
      transform={props.transform || undefined}
    >
      {residentSurface ? (
        <svg
          aria-hidden="true"
          data-raster-visible-viewport="true"
          height={visibleViewport.height}
          overflow="hidden"
          viewBox={`${visibleViewport.x} ${visibleViewport.y} ${visibleViewport.width} ${visibleViewport.height}`}
          width={visibleViewport.width}
          x={visibleViewport.x}
          y={visibleViewport.y}
        >
          <defs>
            <clipPath id={activeClipId}>
              {visibleClipBounds.map((bounds) => (
                <rect
                  height={bounds.height}
                  key={`${bounds.x}:${bounds.y}:${bounds.width}:${bounds.height}`}
                  width={bounds.width}
                  x={bounds.x}
                  y={bounds.y}
                />
              ))}
            </clipPath>
          </defs>
          <g
            clipPath={`url(#${activeClipId})`}
            data-raster-resident-surface="canvas2d"
            data-raster-sampling={sampling ?? "smooth"}
          >
            <RasterCanvas
              artworkOpacity={props.opacity ?? 1}
              canvas={residentSurface.canvas}
              height={display.height}
              pixelGridProps={pixelGridProps}
              sampling={sampling}
              subscribeToSource={subscribeToResidentSource}
              testId="raster-resident-canvas"
              width={display.width}
              x={display.x}
              y={display.y}
            />
          </g>
        </svg>
      ) : (
        <CanvasNativeRasterImage
          {...props}
          artworkOpacity={props.opacity ?? 1}
          pixelGridProps={pixelGridProps}
          renderRootNodeId={props.renderRootNodeId ?? props.nodeId}
          sampling={sampling}
        />
      )}
    </g>
  );
};

const RasterCanvas = ({
  artworkOpacity = 1,
  canvas,
  height,
  pixelGridProps,
  sampling,
  subscribeToSource,
  testId,
  width,
  x,
  y,
}: RasterCanvasProps) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const display = useMemo(
    () => ({ height, width, x, y }),
    [height, width, x, y]
  );
  const sampleSize = useMemo(
    () => ({ height: canvas.height, width: canvas.width }),
    [canvas]
  );
  const { presentation, surfaceRef } = useRasterViewport({
    display,
    layer: pixelGridProps,
    sampling: artworkOpacity > 0 ? sampling : null,
    sampleSize,
  });
  const showsPresentation = Boolean(artworkOpacity > 0 && presentation);

  useCanvasSession(
    useCallback(() => {
      const host = hostRef.current;

      if (!host) {
        return;
      }

      canvas.style.display = showsPresentation ? "none" : "block";
      canvas.style.height = "100%";
      canvas.style.pointerEvents = "none";
      canvas.style.width = "100%";
      canvas.setAttribute("aria-hidden", "true");
      canvas.setAttribute("data-raster-source-canvas", "true");
      const previousParent = canvas.parentElement;
      const previousNextSibling = canvas.nextSibling;

      host.replaceChildren(canvas);

      return () => {
        if (canvas.parentElement === host) {
          host.removeChild(canvas);
        }

        if (previousParent?.isConnected) {
          previousParent.insertBefore(
            canvas,
            previousNextSibling?.parentNode === previousParent
              ? previousNextSibling
              : null
          );
        }
      };
    }, [canvas, showsPresentation])
  );

  const visibleBounds = presentation?.bounds ?? display;

  return (
    <g
      data-raster-canvas-host="true"
      data-testid={`${testId}-surface`}
      ref={surfaceRef}
    >
      <g transform={`translate(${visibleBounds.x} ${visibleBounds.y})`}>
        <foreignObject
          data-raster-working-canvas="true"
          data-testid={testId}
          height={visibleBounds.height}
          overflow="visible"
          pointerEvents="none"
          width={visibleBounds.width}
          x={0}
          y={0}
        >
          <div style={{ height: "100%", position: "relative", width: "100%" }}>
            <div
              ref={hostRef}
              style={{
                height: "100%",
                inset: 0,
                opacity: artworkOpacity,
                position: "absolute",
                width: "100%",
              }}
            />
            {showsPresentation && presentation ? (
              <CanvasRasterViewport
                opacity={artworkOpacity}
                presentation={presentation}
                source={canvas}
                subscribeToSource={subscribeToSource}
              />
            ) : null}
          </div>
        </foreignObject>
      </g>
      <CanvasRasterPixelGrid
        {...pixelGridProps}
        displayPlane={display}
        sampleHeight={canvas.height}
        sampleWidth={canvas.width}
      />
    </g>
  );
};
