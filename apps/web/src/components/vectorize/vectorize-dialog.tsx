import { useState } from "react";
import { CurveIcon } from "@/components/icons/paths";
import { LoadingIcon } from "@/components/icons/status";
import { KeyField } from "@/components/settings/vectorizer";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { useEditorModalBlocking } from "@/embed/use-editor-modal-blocking";
import { useVectorization } from "@/platform/vectorize/use-vectorization";
import { useVectorizerKey } from "@/platform/vectorize/use-vectorizer-key";
import { TraceInks, TraceSettings } from "./trace-settings";
import { VectorPreview } from "./vector-preview";

export const VectorizeAction = ({
  nodeId,
  pending,
}: {
  nodeId: string;
  pending: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const { enabled, ratio } = useEditorValue((editor) => {
    const node = editor.nodes.get(nodeId);
    return {
      enabled: editor.document.canVectorize(nodeId),
      ratio: node?.type === "image" ? node.width / node.height : 1,
    };
  });

  return (
    <>
      <Button
        disabled={pending || !enabled}
        onClick={() => setOpen(true)}
        size="field"
        variant="secondary"
      >
        <CurveIcon />
        Vectorize
      </Button>
      {open && (
        <VectorizeDialog
          nodeId={nodeId}
          onClose={() => setOpen(false)}
          ratio={ratio}
        />
      )}
    </>
  );
};

const VectorizeDialog = ({
  nodeId,
  onClose,
  ratio,
}: {
  nodeId: string;
  onClose: () => void;
  ratio: number;
}) => {
  useEditorModalBlocking(true);
  const { configured, setConfigured } = useVectorizerKey();
  const trace = useVectorization(nodeId, onClose);
  const { applying, error, preview } = trace;
  return (
    <Dialog
      open
      modal
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPopup
        bottomStickOnMobile={false}
        viewportClassName="grid-rows-[1fr_auto_1fr]"
        className="h-[min(700px,calc(100dvh-2rem))] max-w-[760px] overflow-hidden sm:h-[min(488px,calc(100dvh-2rem))]"
      >
        <DialogHeader className="shrink-0">
          <DialogTitle>Vectorize image</DialogTitle>
        </DialogHeader>
        <div className="grid min-h-0 flex-1 content-start gap-5 overflow-y-auto overscroll-contain px-(--dialog-pad) sm:grid-cols-[minmax(0,1fr)_276px] sm:grid-rows-[minmax(0,1fr)] sm:content-stretch sm:overflow-hidden">
          <VectorPreview
            original={trace.original}
            ratio={ratio}
            svg={preview?.svg}
          />
          <div
            className="flex min-h-0 min-w-0 flex-col gap-4 [--field-label-width:78px] [--sidebar-foreground:var(--foreground)] sm:overflow-y-auto sm:overscroll-contain"
            inert={applying || trace.uploading}
          >
            <TraceSettings options={trace.options} update={trace.update} />
            {preview?.flattened && (
              <p className="text-muted-foreground leading-normal" role="status">
                This gradient exceeds the editor’s limits. The preview uses a
                16-color palette instead.
              </p>
            )}
            {trace.waiting && configured === false && (
              <KeyField configured={false} onChange={setConfigured} />
            )}
            {preview && preview.inks.length > 0 && !error && (
              <TraceInks
                edits={trace.edits}
                inks={preview.inks}
                paint={trace.paint}
              />
            )}
            <DialogDescription className="mt-auto">
              {trace.waiting
                ? "Trace image sends this crop to api.punchpress.app. Your original stays in the document."
                : "Creates editable paths and keeps the original image as a hidden layer."}
            </DialogDescription>
          </div>
        </div>
        <DialogFooter className="shrink-0 flex-row items-center">
          <div
            className="text-muted-foreground me-auto flex min-w-0 items-center gap-1.5 tabular-nums"
            aria-live="polite"
          >
            {error ? (
              <>
                <p
                  className="text-destructive-foreground max-h-14 overflow-y-auto wrap-anywhere"
                  role="alert"
                >
                  {error}
                </p>
                <Button variant="outline" onClick={() => trace.update({})}>
                  {trace.cloud ? "Back" : "Retry"}
                </Button>
              </>
            ) : trace.waiting ? (
              <span>
                {configured === false
                  ? "Save your API key to start."
                  : "Cloud vectorization"}
              </span>
            ) : applying || !preview ? (
              <>
                <LoadingIcon className="size-3 motion-safe:animate-spin" />
                {applying ? "Creating paths…" : "Tracing image…"}
              </>
            ) : (
              <span>
                {preview.contours.toLocaleString()}{" "}
                {preview.contours === 1 ? "contour" : "contours"} ·{" "}
                {preview.anchors.toLocaleString()} points
                <span className="hidden sm:inline">
                  {" "}
                  · {preview.width} × {preview.height} px
                </span>
              </span>
            )}
          </div>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          {trace.waiting ? (
            <Button
              disabled={!trace.original || !configured}
              onClick={trace.request}
            >
              Trace image
            </Button>
          ) : (
            <Button disabled={!trace.canApply} onClick={trace.apply}>
              Apply
            </Button>
          )}
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
};
