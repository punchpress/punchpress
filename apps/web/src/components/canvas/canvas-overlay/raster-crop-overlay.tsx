import type { ImageNodeDocument } from "@punchpress/punch-schema";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { useEditorViewportValue } from "../../../editor-react/use-editor-viewport-value";
import { CanvasRasterImage } from "../raster/canvas-raster-image";
import {
  CORNER_HANDLE_BORDER_CLASSES,
  getCropPreviewFrame,
  HANDLE_POSITIONS,
  startCropDrag,
} from "./raster-crop-interactions";

export const CanvasRasterCropOverlay = () => {
  const editor = useEditor();
  const state = useEditorValue((editor, store) => {
    const session = store.rasterCropSession;
    const node = session ? editor.nodes.get(session.nodeId) : null;
    const previewNode = session ? editor.raster.getCropPreviewNode?.() : null;
    const frame = previewNode ? getCropPreviewFrame(editor, previewNode) : null;

    return {
      frame,
      node: node?.type === "image" ? node : null,
      previewNode: previewNode?.type === "image" ? previewNode : null,
      rect: session?.rect || null,
    };
  });
  const isCropping = Boolean(state.node);
  const zoom = useEditorViewportValue((activeEditor) =>
    isCropping ? activeEditor.viewport.zoom : 1
  );
  const clipId = `raster-crop-${useId().replaceAll(":", "")}`;

  if (!(state.node && state.previewNode && state.frame && state.rect)) {
    return null;
  }

  const { frame, node, previewNode, rect } = state;
  const handleSize = 12 / zoom;
  const sideLength = 24 / zoom;
  const previewRect = { ...rect, x: 0, y: 0 };
  const shellStyle = {
    height: frame.bounds.height,
    left: frame.bounds.minX,
    top: frame.bounds.minY,
    transform: frame.transform || undefined,
    transformOrigin: "center center",
    width: frame.bounds.width,
  };

  return (
    <div data-raster-crop-root="true">
      <div className="pointer-events-none absolute -inset-[80000px] z-40 bg-black/45" />
      <div
        className="absolute z-50 overflow-visible"
        data-testid="raster-crop-overlay"
        style={shellStyle}
      >
        <svg
          aria-label="Raster Crop preview"
          className="pointer-events-none absolute inset-0 overflow-visible"
          height={previewNode.height}
          viewBox={`0 0 ${previewNode.width} ${previewNode.height}`}
          width={previewNode.width}
        >
          <defs>
            <clipPath id={clipId}>
              <rect
                height={previewRect.height}
                width={previewRect.width}
                x={previewRect.x}
                y={previewRect.y}
              />
            </clipPath>
            <pattern
              height="12"
              id={`${clipId}-checker`}
              patternUnits="userSpaceOnUse"
              width="12"
            >
              <rect fill="#fff" height="12" width="12" />
              <path d="M0 0h6v6H0zM6 6h6v6H6z" fill="#d9d9d9" />
            </pattern>
          </defs>
          <g clipPath={`url(#${clipId})`}>
            <rect
              fill={`url(#${clipId}-checker)`}
              height={previewRect.height}
              width={previewRect.width}
              x={previewRect.x}
              y={previewRect.y}
            />
            <RasterCropArtwork node={previewNode} />
          </g>
          <rect
            fill="none"
            height={previewRect.height}
            stroke="var(--canvas-selected)"
            strokeWidth={2 / zoom}
            vectorEffect="non-scaling-stroke"
            width={previewRect.width}
            x={previewRect.x}
            y={previewRect.y}
          />
        </svg>
        <button
          aria-label="Move Crop bounds"
          className="absolute cursor-move bg-transparent"
          data-raster-crop-handle="move"
          data-raster-crop-overlay="true"
          onPointerDown={(event) =>
            startCropDrag({ editor, event, handle: "move", node, rect })
          }
          style={{
            height: previewRect.height,
            left: previewRect.x,
            top: previewRect.y,
            width: previewRect.width,
          }}
          type="button"
        />
        {HANDLE_POSITIONS.map(({ handle, left, top }) => {
          const isSide = handle.length === 1;
          const isHorizontalSide = handle === "n" || handle === "s";
          const isVerticalSide = handle === "e" || handle === "w";
          const height = isSide && isHorizontalSide ? handleSize : sideLength;
          const width = isSide && isVerticalSide ? handleSize : sideLength;

          return (
            <button
              aria-label={`Crop ${handle.toUpperCase()} handle`}
              className={
                isSide
                  ? "absolute rounded-sm border border-white bg-[var(--canvas-selected)] shadow-sm"
                  : `absolute border-[var(--canvas-selected)] ${
                      CORNER_HANDLE_BORDER_CLASSES[
                        handle as keyof typeof CORNER_HANDLE_BORDER_CLASSES
                      ]
                    } bg-transparent`
              }
              data-raster-crop-handle={handle}
              data-raster-crop-overlay="true"
              key={handle}
              onPointerDown={(event) =>
                startCropDrag({ editor, event, handle, node, rect })
              }
              style={{
                height,
                left: left(previewRect),
                top: top(previewRect),
                transform: "translate(-50%, -50%)",
                width,
              }}
              type="button"
            />
          );
        })}
        <Button
          className="absolute"
          data-raster-crop-overlay="true"
          data-testid="raster-crop-done"
          onClick={() => editor.raster.commitCrop()}
          size="chrome"
          style={{
            left: previewRect.x + previewRect.width / 2,
            top: previewRect.y + previewRect.height + 16 / zoom,
            transform: `translate(-50%, 0) scale(${1 / zoom})`,
            transformOrigin: "top center",
          }}
          type="button"
        >
          Done
        </Button>
      </div>
    </div>
  );
};

const RasterCropArtwork = ({ node }: { node: ImageNodeDocument }) => (
  <CanvasRasterImage
    baseHeight={node.baseHeight}
    baseWidth={node.baseWidth}
    baseX={node.baseX}
    baseY={node.baseY}
    height={node.height}
    nodeId={node.id}
    pixelGridSurface="crop"
    src={node.src ?? ""}
    width={node.width}
  />
);
