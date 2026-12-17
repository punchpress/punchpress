import type { RasterSampling } from "@punchpress/engine";
import { useCallback, useRef, useSyncExternalStore } from "react";
import { useEditor } from "../../../editor-react/use-editor";
import { getRasterPresentationFootprint } from "./canvas-raster-presentation";

interface CachedRasterSamplingInput {
  displayedHeight: number;
  displayedWidth: number;
  nodeId: string;
  renderRootNodeId: string;
  sampleHeight: number;
  sampleWidth: number;
}

interface RasterSamplingCacheEntry {
  displayedHeight: number;
  displayedWidth: number;
  dragRevision: number;
  nodeRef: unknown;
  renderRootNodeId: string;
  sampleHeight: number;
  sampleWidth: number;
  sampling: RasterSampling | null;
  zoom: number;
}

export const useCachedRasterSampling = ({
  displayedHeight,
  displayedWidth,
  nodeId,
  renderRootNodeId,
  sampleHeight,
  sampleWidth,
}: CachedRasterSamplingInput): RasterSampling | null => {
  const samplingCacheRef = useRef<RasterSamplingCacheEntry | null>(null);

  const activeEditor = useEditor();
  const subscribe = useCallback(
    (listener: () => void) => {
      const unsubscribeViewport =
        activeEditor.viewport.subscribePresentation(listener);
      const unsubscribeDrag =
        activeEditor.selection.preview.subscribeDrag(listener);
      return () => {
        unsubscribeDrag();
        unsubscribeViewport();
      };
    },
    [activeEditor]
  );

  const getSnapshot = () => {
    const zoom = activeEditor.viewport.zoom;
    const preview = activeEditor.selection.preview;
    const dragRevision = preview.drag?.resize ? preview.getDragRevision() : 0;
    const nodeRef = activeEditor.nodes.get(nodeId);
    const cached = samplingCacheRef.current;

    if (
      cached &&
      cached.zoom === zoom &&
      cached.dragRevision === dragRevision &&
      cached.nodeRef === nodeRef &&
      cached.renderRootNodeId === renderRootNodeId &&
      cached.displayedWidth === displayedWidth &&
      cached.displayedHeight === displayedHeight &&
      cached.sampleWidth === sampleWidth &&
      cached.sampleHeight === sampleHeight
    ) {
      return cached.sampling;
    }

    const footprint = getRasterPresentationFootprint(activeEditor, {
      displayedHeight,
      displayedWidth,
      nodeId,
      renderRootNodeId,
      sampleHeight,
      sampleWidth,
      zoom,
    });
    const sampling = activeEditor.raster.getSampling(footprint);
    const direct =
      sampling === "smooth" &&
      Math.min(footprint.width, footprint.height) >= 0.5 &&
      !activeEditor.raster.hasCrop(nodeId);
    const nextSampling = direct ? null : sampling;

    samplingCacheRef.current = {
      displayedHeight,
      displayedWidth,
      dragRevision,
      nodeRef,
      renderRootNodeId,
      sampleHeight,
      sampleWidth,
      sampling: nextSampling,
      zoom,
    };

    return nextSampling;
  };

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
};
