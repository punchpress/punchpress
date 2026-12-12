import type { Dialog as BaseDialogPrimitive } from "@base-ui/react/dialog";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

export type DialogProps = Omit<BaseDialogPrimitive.Root.Props, "onOpenChange"> & {
  onOpenChange?: (
    open: boolean,
    eventDetails?: BaseDialogPrimitive.Root.ChangeEventDetails
  ) => void;
};

export type DialogPopupProps = BaseDialogPrimitive.Popup.Props & {
  backdrop?: boolean;
  variant?: "default" | "prompt";
  blockOutsidePointerEvents?: boolean;
  showCloseButton?: boolean;
  bottomStickOnMobile?: boolean;
  closeProps?: BaseDialogPrimitive.Close.Props;
  viewportClassName?: string;
};

export type DialogFooterProps = ComponentPropsWithoutRef<"div"> & {
  variant?: "default" | "bare";
};

export type DialogPromptActionsProps = {
  onCancel: () => void;
  disabled?: boolean;
  children?: ReactNode;
};

export type DialogPanelProps = ComponentPropsWithoutRef<"div"> & {
  scrollFade?: boolean;
};
