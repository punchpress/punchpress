import type { ReactNode } from "react";
import {
  Dialog,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogPromptActions,
  DialogTitle,
} from "@/components/ui/dialog";
import { useEditor } from "@/editor-react/use-editor";

/**
 * Shared shell for Select menu and Edit > Fill dialogs. Enter submits, and
 * Escape or Cancel closes the engine's dialog slot.
 */
export const PixelSelectionDialog = ({
  children,
  extraAction,
  onConfirm,
  title,
}: {
  children: ReactNode;
  extraAction?: ReactNode;
  onConfirm: () => void;
  title: string;
}) => {
  const editor = useEditor();
  const close = () => editor.pixelSelection.closeDialog();

  return (
    <Dialog
      modal
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
      open
    >
      <DialogPopup
        bottomStickOnMobile={false}
        className="max-w-sm"
        data-testid="pixel-selection-dialog"
        showCloseButton={false}
        variant="prompt"
      >
        <form
          className="flex min-h-0 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            onConfirm();
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <DialogPanel>
            <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2">
              {children}
            </div>
          </DialogPanel>
          <DialogPromptActions onCancel={close}>
            {extraAction ? <div className="me-auto">{extraAction}</div> : null}
          </DialogPromptActions>
        </form>
      </DialogPopup>
    </Dialog>
  );
};

export const PixelSelectionDialogField = ({
  children,
  label,
}: {
  children: ReactNode;
  label?: string;
}) => (
  <>
    <span className="text-(length:--chrome-text) text-muted-foreground">
      {label}
    </span>
    <div className="flex min-w-0 items-center gap-2">{children}</div>
  </>
);

export const PixelSelectionDialogCheck = ({
  children,
}: {
  children: ReactNode;
}) => (
  // biome-ignore lint/a11y/noLabelWithoutControl: the control is a child.
  <label className="text-(length:--chrome-text) flex items-center gap-2 text-foreground">
    {children}
  </label>
);
