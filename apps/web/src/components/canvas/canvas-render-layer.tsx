import type {
  RenderComposite,
  RenderItem,
  RenderLayer,
} from "@punchpress/engine";
import { type CSSProperties, memo, type ReactNode, useId, useRef } from "react";
import { PERF_COUNTERS } from "@/performance/telemetry";
import { useEditor } from "../../editor-react/use-editor";
import { usePerformanceRenderCounter } from "../../performance/use-performance-render-counter";
import { CanvasNode } from "./canvas-node/canvas-node";
import { renderSvgElement } from "./canvas-node/svg-element";
import { useCompositePaint } from "./composite/use-composite-paint";
import { getCssDropShadow } from "./css-drop-shadow";
import { usePresentationElementRef } from "./placement/presentation-elements";
import { useLayerComposite } from "./use-layer-composite";

const CanvasRenderLayer = memo(function CanvasRenderLayer({
  layer,
}: {
  layer: RenderLayer;
}) {
  usePerformanceRenderCounter(PERF_COUNTERS.renderLayerComposite);
  const editor = useEditor();
  const filterId = `pp${useId().replace(/[^a-zA-Z0-9_-]/g, "")}-fx`;
  const presentationRef = usePresentationElementRef(layer.nodeId);
  const { clip, effects } = useLayerComposite(layer);
  const style: CSSProperties = {};

  if (layer.opacity < 1) {
    style.opacity = layer.opacity;
  }

  const cssShadow = effects ? getCssDropShadow(effects) : null;

  if (cssShadow) {
    style.filter = cssShadow;
  } else if (effects) {
    style.filter = `url(#${filterId})`;
  }

  const effectLayer = (
    <div
      className="pointer-events-none absolute top-0 left-0 h-0 w-0"
      data-render-layer={layer.nodeId}
      style={style}
    >
      <CanvasRenderItems items={layer.children} />
      {effects && !cssShadow ? (
        <svg
          aria-hidden="true"
          className="absolute overflow-visible"
          height={0}
          width={0}
        >
          <defs>
            {renderSvgElement(
              editor.appearance.effects.buildFilter(effects, filterId)
            )}
          </defs>
        </svg>
      ) : null}
    </div>
  );

  return (
    <div
      className="pointer-events-none absolute top-0 left-0 h-0 w-0 origin-top-left"
      data-presentation-node-id={layer.nodeId}
      ref={presentationRef}
      style={{
        mixBlendMode: layer.blendMode,
        isolation: layer.clip ? "isolate" : undefined,
      }}
    >
      {clip ? (
        <ArtboardClip clip={clip}>{effectLayer}</ArtboardClip>
      ) : (
        effectLayer
      )}
    </div>
  );
});

const ArtboardClip = ({
  children,
  clip,
}: {
  children: ReactNode;
  clip: NonNullable<RenderLayer["clip"]>;
}) => {
  return (
    <div
      className="pointer-events-none absolute"
      data-render-clip={true}
      style={{
        height: clip.height,
        left: clip.minX,
        overflow: "clip",
        top: clip.minY,
        width: clip.width,
      }}
    >
      <div
        className="pointer-events-none absolute h-0 w-0"
        style={{ left: -clip.minX, top: -clip.minY }}
      >
        {children}
      </div>
    </div>
  );
};

const CanvasComposite = memo(function CanvasComposite({
  composite,
}: {
  composite: RenderComposite;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useCompositePaint(composite.nodeId, canvasRef);

  return (
    <>
      <canvas
        className="pointer-events-none absolute"
        data-composite-node-id={composite.nodeId}
        ref={canvasRef}
      />
      <div
        className="pointer-events-none absolute top-0 left-0 h-0 w-0"
        data-composite-items={composite.nodeId}
        style={{ opacity: 0 }}
      >
        <CanvasRenderItems items={composite.children} />
      </div>
    </>
  );
});

export const CanvasRenderItems = ({ items }: { items: RenderItem[] }) => {
  return items.map((item) => {
    if (item.kind === "layer") {
      return <CanvasRenderLayer key={item.nodeId} layer={item} />;
    }

    if (item.kind === "composite") {
      return (
        <CanvasComposite composite={item} key={`composite:${item.nodeId}`} />
      );
    }

    return <CanvasNode key={item.nodeId} nodeId={item.nodeId} />;
  });
};
