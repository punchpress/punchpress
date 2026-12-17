import type { RasterSampling } from "@punchpress/engine";
import { useRef } from "react";
import { useEditorViewportValue } from "../../../editor-react/use-editor-viewport-value";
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
  sampling: RasterSampling;
  zoom: number;
}

export const useCachedRasterSampling = ({
  displayedHeight,
  displayedWidth,
  nodeId,
  renderRootNodeId,
  sampleHeight,
  sampleWidth,
}: CachedRasterSamplingInput): RasterSampling => {
  const samplingCacheRef = useRef<RasterSamplingCacheEntry | null>(null);

  return useEditorViewportValue((activeEditor) => {
    const zoom = activeEditor.viewport.zoom;
    const dragRevision = activeEditor.selection.preview.getDragRevision();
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

    const nextSampling = activeEditor.raster.getSampling(
      getRasterPresentationFootprint(activeEditor, {
        displayedHeight,
        displayedWidth,
        nodeId,
        renderRootNodeId,
        sampleHeight,
        sampleWidth,
        zoom,
      })
    );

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
  });
};
