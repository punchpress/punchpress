"use client";

import { Toast as BaseToast } from "@base-ui/react/toast";
import {
  createContext,
  type ReactElement,
  type ReactNode,
  useCallback,
  useContext,
  useState,
} from "react";
import { Icon as GlyphView } from "@/components/icons/icon";
import {
  ErrorIcon,
  InfoIcon,
  LoadingIcon,
  SuccessIcon,
  WarningIcon,
} from "@/components/icons/status";

import { cn } from "@/lib/utils";

import { buttonVariants } from "./button";

const TOAST_ICONS = {
  error: ErrorIcon,
  info: InfoIcon,
  loading: LoadingIcon,
  success: SuccessIcon,
  warning: WarningIcon,
} as const;

export type ToastManager = ReturnType<typeof BaseToast.createToastManager>;

const ToastManagerContext = createContext<ToastManager | null>(null);

export type ToastPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

type ToastProviderProps = BaseToast.Provider.Props & {
  position?: ToastPosition;
};

export interface ShowToastOptions {
  actionProps?: Parameters<ToastManager["add"]>[0]["actionProps"];
  message: ReactNode;
  priority?: "high" | "low";
  timeout?: number;
  type?: keyof typeof TOAST_ICONS;
}

// Without a ToastProvider (a bare embedded canvas) toasts are dropped.
export const useShowToast = () => {
  const toastManager = useToastManager();

  return useCallback(
    (options: ShowToastOptions) => showToastWith(toastManager, options),
    [toastManager]
  );
};

export const useToastManager = () => useContext(ToastManagerContext);

export const showToastWith = (
  toastManager: ToastManager | null | undefined,
  { message, ...options }: ShowToastOptions
) => {
  return toastManager?.add({
    actionProps: options.actionProps,
    priority: options.priority,
    timeout:
      options.timeout ??
      (options.type === "success" && !options.actionProps ? 2200 : 4000),
    title: message,
    type: options.type,
  });
};

export const ToastProvider = ({
  children,
  position = "top-center",
  ...props
}: ToastProviderProps): ReactElement => {
  const [toastManager] = useState(BaseToast.createToastManager);

  return (
    <ToastManagerContext.Provider value={toastManager}>
      <BaseToast.Provider toastManager={toastManager} {...props}>
        {children}
        <Toasts position={position} />
      </BaseToast.Provider>
    </ToastManagerContext.Provider>
  );
};

const Toasts = ({ position }: { position: ToastPosition }): ReactElement => {
  const { toasts } = BaseToast.useToastManager();

  return (
    <BaseToast.Viewport
      className="pointer-events-none absolute z-60 flex max-h-full w-max max-w-[min(360px,calc(100%-24px))] flex-col gap-1.5"
      data-position={position}
      data-slot="toast-viewport"
    >
      {toasts.map((toast) => (
        <ToastCard key={toast.id} position={position} toast={toast} />
      ))}
    </BaseToast.Viewport>
  );
};

const ToastCard = ({
  position,
  toast,
}: {
  position: ToastPosition;
  toast: ReturnType<typeof BaseToast.useToastManager>["toasts"][number];
}): ReactElement => {
  const Icon = toast.type
    ? TOAST_ICONS[toast.type as keyof typeof TOAST_ICONS]
    : null;
  const message = toast.title || toast.description || null;

  return (
    <BaseToast.Root
      className="pointer-events-auto w-fit max-w-full select-none rounded-(--surface-radius) border border-foreground/10 bg-popover/95 text-popover-foreground shadow-[0_2px_4px_#0001,0_6px_18px_#0001] backdrop-blur-md transition-[opacity,translate] duration-150 data-limited:hidden data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none"
      data-position={position}
      data-slot="toast-card"
      swipeDirection={getToastSwipeDirection(position)}
      toast={toast}
    >
      <BaseToast.Content className="text-(length:--chrome-text) flex min-h-8 items-center gap-3 px-2.5 py-1.5">
        <div className="flex min-w-0 flex-1 gap-2">
          {Icon ? (
            <div
              className="shrink-0 [&>svg]:h-4 [&>svg]:w-4 [&_svg]:pointer-events-none [&_svg]:shrink-0"
              data-slot="toast-icon"
            >
              <GlyphView
                className={getToastIconClassName(toast.type)}
                color="currentColor"
                icon={Icon}
                size={16}
                strokeWidth={1.9}
              />
            </div>
          ) : null}

          <div
            className="min-w-0 font-medium leading-4 [overflow-wrap:anywhere]"
            data-slot="toast-message"
            title={typeof message === "string" ? message : undefined}
          >
            {message}
          </div>
        </div>

        {toast.actionProps ? (
          <BaseToast.Action
            className={cn(
              buttonVariants({ size: "field", variant: "outline" }),
              "shrink-0"
            )}
            data-slot="toast-action"
          >
            {toast.actionProps.children}
          </BaseToast.Action>
        ) : null}
      </BaseToast.Content>
    </BaseToast.Root>
  );
};

const getToastSwipeDirection = (
  position: ToastPosition
): BaseToast.Root.Props["swipeDirection"] => {
  const verticalDirection = position.startsWith("top") ? "up" : "down";

  if (position.includes("center")) {
    return [verticalDirection];
  }

  if (position.includes("left")) {
    return ["left", verticalDirection];
  }

  return ["right", verticalDirection];
};

const getToastIconClassName = (type?: string) => {
  if (type === "error") {
    return "text-destructive";
  }

  if (type === "info") {
    return "text-info";
  }

  if (type === "success") {
    return "text-success";
  }

  if (type === "warning") {
    return "text-warning";
  }

  if (type === "loading") {
    return "animate-spin opacity-80";
  }

  return "";
};
