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
import { isToolAvailable } from "@/platform/image-tools/availability";
import { useAnalysis } from "@/platform/image-tools/use-analysis";
import { useImageToolsKey } from "@/platform/image-tools/use-image-tools-key";
import { ToolStatus } from "./tool-status";

const working = { analyze: "Analyzing image…", inspect: "Opening Inspector…" };

export const AnalysisDialog = ({
  nodeId,
  onClose,
}: {
  nodeId: string;
  onClose: () => void;
}) => {
  useEditorModalBlocking(true);
  const { configured, setConfigured } = useImageToolsKey();
  const tool = useAnalysis(nodeId);
  const { findings, size } = tool;
  const disabled = !(tool.ready && configured);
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
        className="max-h-[calc(100dvh-2rem)] max-w-[440px] overflow-hidden"
        viewportClassName="grid-rows-[1fr_auto_1fr]"
      >
        <DialogHeader className="shrink-0">
          <DialogTitle>Analyze image</DialogTitle>
        </DialogHeader>
        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-(--dialog-pad)">
          {findings && (
            <section aria-label="Findings" className="grid gap-2">
              <h3>{findings.title}</h3>
              <ul className="text-muted-foreground grid list-disc gap-1.5 ps-4 leading-normal">
                {findings.lines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </section>
          )}
          {configured === false && (
            <KeyField configured={false} onChange={setConfigured} />
          )}
          <DialogDescription>
            {tool.compares
              ? "Sends this cutout and its hidden original to api.punchpress.app to compare them."
              : "Sends this image to api.punchpress.app."}{" "}
            The Inspector opens in its own window.
          </DialogDescription>
        </div>
        <DialogFooter className="shrink-0 flex-row items-center">
          <ToolStatus
            busy={
              tool.active &&
              (tool.slow ? "Still working…" : working[tool.active])
            }
            error={tool.error}
            idle={
              configured === false
                ? "Save your API key to start."
                : size
                  ? `${size.width} × ${size.height} px`
                  : ""
            }
            onRetry={tool.retry}
          />
          <Button onClick={onClose} variant="ghost">
            {findings ? "Done" : "Cancel"}
          </Button>
          {isToolAvailable("inspect") && (
            <Button
              disabled={disabled}
              onClick={tool.inspect}
              variant="outline"
            >
              Open Inspector
            </Button>
          )}
          {isToolAvailable("analyze") && (
            <Button disabled={disabled} onClick={tool.analyze}>
              Analyze
            </Button>
          )}
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
};
