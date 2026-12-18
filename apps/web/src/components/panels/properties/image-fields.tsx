import { useCallback, useRef, useState } from "react";
import { LinkIcon, UnlinkIcon } from "@/components/icons/editing";
import { LoadingIcon } from "@/components/icons/status";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import { Toggle } from "@/components/ui/toggle";
import { VectorizeAction } from "@/components/vectorize/vectorize-dialog";
import { PERF_COUNTERS } from "@/performance/telemetry";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorPreviewValue } from "../../../editor-react/use-editor-preview-value";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { PixelActions } from "./adjustment-picker";
import { FieldPair, FieldRow, Section } from "./field-primitives";

const IMAGE_SIZE_RANGE = { min: 1, max: 16_384 };
const RESIZE_STATUS_DELAY_MS = 150;

export const ImageFields = ({ nodeId }: { nodeId: string }) => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderPanelPropertiesSection);
  const editor = useEditor();
  const resizeSessionRef = useRef<ReturnType<
    typeof editor.raster.beginResize
  > | null>(null);
  const size = useEditorValue((editor, state) => {
    const node = editor.nodes.get(nodeId);
    const width = editor.selection.getProperty("width", state.selectedNodeIds);
    const height = editor.selection.getProperty(
      "height",
      state.selectedNodeIds
    );

    const image = node?.type === "image" ? node : null;

    return {
      available: Boolean(image && width && height),
      height: image?.height ?? (height?.value as number | undefined),
      width: image?.width ?? (width?.value as number | undefined),
    };
  });
  const resize = useEditorPreviewValue((activeEditor) => {
    const state = activeEditor.raster.getResizeState(nodeId);
    const preview = activeEditor.selection.preview.drag;
    const previewUpdate = preview?.nodeIds?.includes(nodeId)
      ? preview.resize?.nodeUpdate
      : null;

    return {
      height:
        state?.targetHeight ??
        (previewUpdate?.height as number | undefined) ??
        size.height,
      locked: activeEditor.raster.isAspectRatioLocked(nodeId),
      pending: Boolean(state),
      width:
        state?.targetWidth ??
        (previewUpdate?.width as number | undefined) ??
        size.width,
    };
  });
  const [showsStatus, setShowsStatus] = useState(false);
  const [wasPending, setWasPending] = useState(resize.pending);

  if (resize.pending !== wasPending) {
    setWasPending(resize.pending);
    if (!resize.pending) {
      setShowsStatus(false);
    }
  }

  const fieldsetRef = useCallback(
    (node: HTMLFieldSetElement | null) => {
      if (!(node && resize.pending)) {
        return;
      }

      const timer = window.setTimeout(() => {
        setShowsStatus(true);
      }, RESIZE_STATUS_DELAY_MS);

      return () => {
        window.clearTimeout(timer);
      };
    },
    [resize.pending]
  );

  if (!size.available) {
    return null;
  }

  const beginResize = () => {
    resizeSessionRef.current ??= editor.raster.beginResize(nodeId);
  };
  const updateResize = (size: { height?: number; width?: number }) => {
    const session = resizeSessionRef.current;

    if (session) {
      editor.raster.updateResize(session, size);
      return;
    }

    return editor.raster.resize(nodeId, size);
  };
  const commitResize = () => {
    const session = resizeSessionRef.current;
    resizeSessionRef.current = null;

    if (session) {
      return editor.raster.commitResize(session);
    }
  };

  const lockLabel = resize.locked
    ? "Unlock image aspect ratio"
    : "Lock image aspect ratio";

  return (
    <Section title="Image" actions={<PixelActions />}>
      <fieldset
        aria-label="Image dimensions"
        className="m-0 min-w-0 border-0 p-0"
        ref={fieldsetRef}
      >
        <FieldPair
          action={
            <Toggle
              aria-label={lockLabel}
              data-image-dimensions-link=""
              disabled={resize.pending}
              onPressedChange={(locked) => {
                editor.raster.setAspectRatioLocked(nodeId, locked);
              }}
              pressed={resize.locked}
              size="icon-field"
              title={lockLabel}
              type="button"
            >
              {resize.locked ? <LinkIcon /> : <UnlinkIcon />}
            </Toggle>
          }
          label="Size"
        >
          <FieldRow label="W">
            <ScrubSlider
              ariaLabel="Image width"
              disabled={resize.pending}
              max={IMAGE_SIZE_RANGE.max}
              min={IMAGE_SIZE_RANGE.min}
              onScrubEnd={commitResize}
              onScrubStart={beginResize}
              onValueChange={(nextWidth) => updateResize({ width: nextWidth })}
              size="field"
              value={resize.width ?? 0}
            />
          </FieldRow>
          <FieldRow label="H">
            <ScrubSlider
              ariaLabel="Image height"
              disabled={resize.pending}
              max={IMAGE_SIZE_RANGE.max}
              min={IMAGE_SIZE_RANGE.min}
              onScrubEnd={commitResize}
              onScrubStart={beginResize}
              onValueChange={(nextHeight) =>
                updateResize({ height: nextHeight })
              }
              size="field"
              value={resize.height ?? 0}
            />
          </FieldRow>
        </FieldPair>
      </fieldset>

      {(import.meta.env.VITE_VECTORIZER_ENABLED === "true" ||
        window.electron?.vectorizer) && (
        <VectorizeAction
          key={nodeId}
          nodeId={nodeId}
          pending={resize.pending}
        />
      )}
      {showsStatus ? (
        <div
          className="text-foreground/56 flex min-w-0 items-center gap-1.5 ps-(--field-label-width) text-(length:--field-text)"
          data-image-resize-status=""
        >
          <LoadingIcon className="size-3 animate-spin" />
          <span>Resizing…</span>
        </div>
      ) : null}
    </Section>
  );
};
