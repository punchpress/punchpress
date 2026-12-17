import type {
  RasterDirtyRegion,
  RasterPresentationListener,
  RasterSampling,
} from "@punchpress/engine";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorSelectionDragPreviewValue } from "../../../editor-react/use-editor-selection-drag-preview-value";
import { useEditorSurfaceValue } from "../../../editor-react/use-editor-surface-value";
import { useContainer } from "../../../embed/container-context";
import { unionRects } from "../../../platform/raster/canvas2d-raster-patches";
import {
  getExactRasterCanvasLayout,
  getNativeRasterViewportPresentation,
} from "./canvas-native-raster-presentation";
import {
  drawRasterViewport,
  type RasterViewportPresentation,
  getPresentationKey,
} from "./canvas-raster-viewport-draw";

export const CanvasRasterViewport = ({
  opacity = 1,
  presentation,
  source,
  subscribeToSource,
}: {
  opacity?: number;
  presentation: RasterViewportPresentation;
  source: CanvasImageSource;
  subscribeToSource?: (listener: RasterPresentationListener) => () => void;
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useLayoutEffect(() => {
    drawRasterViewport(canvasRef.current, presentation, source);

    if (!subscribeToSource) {
      return;
    }

    let frameId = 0;
    let pending: RasterDirtyRegion | undefined;
    const redraw = () => {
      frameId = 0;
      drawRasterViewport(canvasRef.current, presentation, source, pending);
    };
    const unsubscribe = subscribeToSource((dirty) => {
      if (frameId) {
        pending = dirty && pending ? unionRects(pending, dirty) : undefined;
      } else {
        pending = dirty;
        frameId = requestAnimationFrame(redraw);
      }
    });

    return () => {
      unsubscribe();
      cancelAnimationFrame(frameId);
    };
  }, [presentation, source, subscribeToSource]);

  return (
    <canvas
      data-raster-exact-backing={presentation.smooth ? undefined : "true"}
      data-raster-native-destination-height={presentation.destination.height}
      data-raster-native-destination-width={presentation.destination.width}
      data-raster-native-destination-x={presentation.destination.x}
      data-raster-native-destination-y={presentation.destination.y}
      data-raster-native-source-height={presentation.sourceHeight}
      data-raster-native-source-width={presentation.sourceWidth}
      data-raster-native-source-x={presentation.sourceX}
      data-raster-native-source-y={presentation.sourceY}
      height={presentation.backingHeight}
      ref={canvasRef}
      style={{
        display: "block",
        imageRendering: "auto",
        opacity,
        pointerEvents: "none",
        ...getExactRasterCanvasLayout(presentation),
      }}
      width={presentation.backingWidth}
    />
  );
};

export const useRasterViewport = ({
  display,
  layer,
  sampling,
  sampleSize,
}: {
  display: { height: number; width: number; x: number; y: number };
  layer: {
    nodeId: string;
    width: number;
    height: number;
    surface?: "crop" | "node";
  };
  sampling: RasterSampling | null;
  sampleSize: { height: number; width: number } | null;
}) => {
  const editor = useEditor();
  const surfaceRef = useRef<SVGGElement | null>(null);
  const hostSize = useContainerSize();
  const [, setPlacementRevision] = useState(0);
  const [presentation, setPresentation] = useState<ReturnType<
    typeof getNativeRasterViewportPresentation
  > | null>(null);

  useEditorSurfaceValue((_, state) => ({
    nodes: state.nodes,
    viewport: state.viewport,
  }));
  useEditorSelectionDragPreviewValue((editor) => editor.selection.preview.drag);
  const crop =
    layer.surface !== "crop" && editor.raster.hasCrop(layer.nodeId)
      ? layer
      : undefined;
  const enabled = sampling !== null;
  useSyncExternalStore(
    useCallback(
      (listener) =>
        enabled
          ? editor.viewport.subscribePresentation(listener)
          : () => undefined,
      [editor, enabled]
    ),
    useCallback(
      () => (enabled ? editor.viewport.getPresentationRevision() : 0),
      [editor, enabled]
    ),
    () => 0
  );
  useLayoutEffect(() => {
    return editor.nodes.subscribePlacementSurface(() => {
      setPlacementRevision((revision) => revision + 1);
    });
  }, [editor]);
  useLayoutEffect(() => {
    const surface = surfaceRef.current;
    const host = editor.hostRef;

    if (!(
      enabled &&
      host &&
      sampleSize &&
      surface &&
      hostSize.height > 0 &&
      hostSize.width > 0
    )) {
      setPresentation(null);
      return;
    }

    const matrix = surface.getScreenCTM();

    if (!matrix) {
      setPresentation(null);
      return;
    }

    const inverse = matrix.inverse();
    const hostRect = host.getBoundingClientRect();
    const viewportPoints = [
      new DOMPoint(hostRect.left, hostRect.top),
      new DOMPoint(hostRect.right, hostRect.top),
      new DOMPoint(hostRect.right, hostRect.bottom),
      new DOMPoint(hostRect.left, hostRect.bottom),
    ].map((point) => point.matrixTransform(inverse));
    const backingLimit = Math.ceil(
      Math.hypot(hostRect.width, hostRect.height) * window.devicePixelRatio
    );

    const nextPresentation = getNativeRasterViewportPresentation({
      backingLimit: {
        height: backingLimit,
        width: backingLimit,
      },
      crop,
      smooth: sampling === "smooth",
      devicePixelRatio: window.devicePixelRatio,
      display,
      sampleSize,
      screenScale: {
        x: Math.hypot(matrix.a, matrix.b),
        y: Math.hypot(matrix.c, matrix.d),
      },
      visibleBounds: {
        maxX: Math.max(...viewportPoints.map((point) => point.x)),
        maxY: Math.max(...viewportPoints.map((point) => point.y)),
        minX: Math.min(...viewportPoints.map((point) => point.x)),
        minY: Math.min(...viewportPoints.map((point) => point.y)),
      },
    });

    setPresentation((current) =>
      getPresentationKey(current) === getPresentationKey(nextPresentation)
        ? current
        : nextPresentation
    );
  });

  return { presentation, surfaceRef };
};

const useContainerSize = () => {
  const container = useContainer();
  const [size, setSize] = useState({ height: 0, width: 0 });

  useLayoutEffect(() => {
    const update = () => {
      setSize({
        height: container.clientHeight,
        width: container.clientWidth,
      });
    };
    const observer = new ResizeObserver(update);

    update();
    observer.observe(container);
    return () => {
      observer.disconnect();
    };
  }, [container]);

  return size;
};
