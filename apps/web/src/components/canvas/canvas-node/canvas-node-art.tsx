import { memo, type ReactNode, useId } from "react";
import { cn } from "@/lib/utils";
import { CanvasRasterImage } from "../raster/canvas-raster-image";
import { CanvasAppearanceObjects } from "./canvas-appearance-objects";
import { CanvasEffectOwner } from "./canvas-effect-owner";
import { CanvasFallbackText } from "./canvas-fallback-text";
import type { selectNodeArtState } from "./node-art-state";
import { CanvasNodeRenderTree } from "./node-render-tree";

type NodeArtState = NonNullable<ReturnType<typeof selectNodeArtState>>;

export interface CanvasNodeArtProps {
  allowImageOverflow?: boolean;
  bbox: NodeArtState["bbox"];
  effects: NodeArtState["effects"];
  fallbackPaint: NodeArtState["fallbackPaint"];
  fallbackText: NodeArtState["fallbackText"];
  height: number;
  image: NodeArtState["image"];
  isEditing: boolean;
  isEditingText?: boolean;
  isInteractionProxy: boolean;
  objects: NodeArtState["objects"];
  opacity: number;
  renderRootNodeId: string;
  renderTree: NodeArtState["renderTree"];
  width: number;
}

export const CanvasNodeArt = memo(function CanvasNodeArt({
  allowImageOverflow,
  bbox,
  effects,
  fallbackPaint,
  fallbackText,
  height,
  isEditing,
  isEditingText,
  isInteractionProxy,
  image,
  objects,
  opacity,
  renderRootNodeId,
  renderTree,
  width,
}: CanvasNodeArtProps) {
  const idPrefix = `pp${useId().replace(/[^a-zA-Z0-9_-]/g, "")}-`;
  let renderedContent: ReactNode = null;

  if (!isInteractionProxy) {
    if (image) {
      renderedContent = (
        <CanvasRasterImage
          baseHeight={image.baseHeight}
          baseWidth={image.baseWidth}
          baseX={image.baseX}
          baseY={image.baseY}
          height={image.height}
          nodeId={image.id}
          renderRootNodeId={renderRootNodeId}
          src={image.src ?? ""}
          width={image.width}
        />
      );
    } else if (renderTree) {
      renderedContent = (
        <CanvasNodeRenderTree
          idPrefix={idPrefix}
          isEditing={isEditing}
          items={renderTree}
          renderRootNodeId={renderRootNodeId}
        />
      );
    } else if (fallbackText) {
      renderedContent = (
        <CanvasEffectOwner effects={effects} idPrefix={idPrefix}>
          <CanvasFallbackText
            {...fallbackText}
            {...fallbackPaint}
            isEditing={isEditing}
          />
        </CanvasEffectOwner>
      );
    } else {
      renderedContent = (
        <CanvasEffectOwner effects={effects} idPrefix={idPrefix}>
          <CanvasAppearanceObjects
            idPrefix={idPrefix}
            isEditing={isEditing}
            objects={objects}
          />
        </CanvasEffectOwner>
      );
    }
  }

  return (
    <svg
      aria-label="Canvas node"
      className={cn(
        "pointer-events-none block h-full w-full",
        image && !allowImageOverflow ? "overflow-hidden" : "overflow-visible"
      )}
      data-testid={isEditingText ? "canvas-text-preview" : undefined}
      height={height}
      role="img"
      viewBox={`0 0 ${width} ${height}`}
      width={width}
    >
      <g
        opacity={opacity ?? 1}
        transform={`translate(${-bbox.minX} ${-bbox.minY})`}
      >
        {isInteractionProxy ? (
          <rect
            fill="rgba(0, 0, 0, 0.08)"
            height={bbox.height}
            stroke="rgba(0, 0, 0, 0.28)"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
            width={bbox.width}
            x={bbox.minX}
            y={bbox.minY}
          />
        ) : null}
        {renderedContent}
      </g>
    </svg>
  );
});
