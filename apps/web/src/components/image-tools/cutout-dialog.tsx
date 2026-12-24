import { useState } from "react";
import { KeyField } from "@/components/settings/image-tools";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { useEditorModalBlocking } from "@/embed/use-editor-modal-blocking";
import { useCutout } from "@/platform/image-tools/use-cutout";
import { useImageToolsKey } from "@/platform/image-tools/use-image-tools-key";
import { ComparePreview } from "./compare-preview";
import { Segments } from "./segments";
import { ToolStatus } from "./tool-status";

const backdrops = { grid: "Grid", light: "Light", dark: "Dark" };
const backdropClass = {
  grid: "export-checkerboard",
  light: "bg-white",
  dark: "bg-neutral-900",
};

export const CutoutDialog = ({
  nodeId,
  onClose,
  ratio,
}: {
  nodeId: string;
  onClose: () => void;
  ratio: number;
}) => {
  useEditorModalBlocking(true);
  const { configured, setConfigured } = useImageToolsKey();
  const [backdrop, setBackdrop] = useState<keyof typeof backdrops>("grid");
  const tool = useCutout(nodeId, onClose);
  const { cutout } = tool;
  const removing = tool.slow
    ? "Still working. This can take up to 3 minutes…"
    : "Removing background…";
  return (
    <Dialog
      modal
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      open
    >
      <DialogPopup
        bottomStickOnMobile={false}
        className="h-[min(560px,calc(100dvh-2rem))] max-w-[520px] overflow-hidden"
        viewportClassName="grid-rows-[1fr_auto_1fr]"
      >
        <DialogHeader className="shrink-0">
          <DialogTitle>Remove background</DialogTitle>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-4 px-(--dialog-pad)">
          <div className="grid min-h-0 flex-1">
            <ComparePreview
              backdrop={backdropClass[backdrop]}
              label="Cutout"
              original={tool.original}
              ratio={ratio}
              result={cutout?.image}
            />
          </div>
          {cutout && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground px-1">Preview on</span>
              <Segments
                choices={backdrops}
                label="Preview on"
                onChange={setBackdrop}
                value={backdrop}
              />
            </div>
          )}
          {configured === false && (
            <KeyField configured={false} onChange={setConfigured} />
          )}
          <DialogDescription>
            {cutout
              ? "Places the cutout over the original, which stays as a hidden layer."
              : "Sends this image to api.punchpress.app. Your original stays in the document."}
          </DialogDescription>
        </div>
        <DialogFooter className="shrink-0 flex-row items-center">
          <ToolStatus
            busy={
              tool.running ? (cutout ? "Placing cutout…" : removing) : undefined
            }
            error={tool.error}
            idle={
              cutout
                ? `${cutout.width} × ${cutout.height} px`
                : configured === false
                  ? "Save your API key to start."
                  : ""
            }
            onRetry={tool.retry}
          />
          <Button onClick={onClose} variant="ghost">
            Cancel
          </Button>
          {cutout ? (
            <Button disabled={!tool.canApply} onClick={tool.apply}>
              Apply
            </Button>
          ) : (
            <Button
              disabled={!(tool.canRequest && configured)}
              onClick={tool.request}
            >
              Remove background
            </Button>
          )}
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
};
