import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useEditor } from "./use-editor";

export interface ResidentRasterSurfaceRequest {
  baseHeight?: number;
  baseWidth?: number;
  baseX?: number;
  baseY?: number;
  height: number;
  nodeId: string;
  src: string;
  width: number;
}

export const useResidentRasterSurface = ({
  baseHeight,
  baseWidth,
  baseX,
  baseY,
  height,
  nodeId,
  src,
  width,
}: ResidentRasterSurfaceRequest) => {
  const editor = useEditor();
  const runtime = editor.rasterSurface;
  const subscribe = useCallback(
    (listener: () => void) =>
      runtime?.subscribe?.(listener) ?? (() => undefined),
    [runtime]
  );
  const getSnapshot = useCallback(
    () => runtime?.getPresentation?.(nodeId) ?? null,
    [nodeId, runtime]
  );
  const presentation = useSyncExternalStore(subscribe, getSnapshot, () => null);

  useEffect(() => {
    if (!(src && runtime?.ensureSurface && !presentation)) {
      return;
    }

    let active = true;

    const sourceBounds = {
      height: baseHeight ?? height,
      width: baseWidth ?? width,
      x: baseX ?? 0,
      y: baseY ?? 0,
    };
    const bounds = editor.raster.getSurfaceBounds(nodeId) ?? sourceBounds;
    const pixelSize = editor.raster.getSurfacePixelSize(nodeId) ?? {
      height: Math.max(1, Math.ceil(bounds.height)),
      width: Math.max(1, Math.ceil(bounds.width)),
    };

    runtime
      .ensureSurface({
        bounds,
        height: pixelSize.height,
        id: nodeId,
        sourceBounds,
        src,
        width: pixelSize.width,
      })
      .catch((error) => {
        if (active) {
          console.error("Failed to prepare Canvas2D Raster surface", error);
        }
      });

    return () => {
      active = false;
    };
  }, [
    baseHeight,
    baseWidth,
    baseX,
    baseY,
    editor,
    height,
    nodeId,
    presentation,
    runtime,
    src,
    width,
  ]);

  return presentation;
};
