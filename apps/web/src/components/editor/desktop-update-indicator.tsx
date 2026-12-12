import type { DesktopUpdateStatus } from "@punchpress/desktop-ipc";
import { type CSSProperties, useCallback, useState } from "react";
import { ExportIcon } from "@/components/icons/documents";
import { Icon as GlyphView } from "@/components/icons/icon";
import { ErrorIcon, LoadingIcon, SuccessIcon } from "@/components/icons/status";
import { Button } from "@/components/ui/button";
import { useDesktopUpdateStatus } from "@/hooks/use-desktop-update-status";
import { cn } from "@/lib/utils";

export const DesktopUpdateIndicator = () => {
  const { isDesktopShell, restartToUpdate, status } = useDesktopUpdateStatus();
  const isReady = status.phase === "ready";
  const [dismissedStatus, setDismissedStatus] =
    useState<DesktopUpdateStatus | null>(null);

  const outputRef = useCallback(
    (node: HTMLOutputElement | null) => {
      if (
        !node ||
        (status.phase !== "up-to-date" && status.phase !== "error")
      ) {
        return;
      }

      const timeout = window.setTimeout(() => setDismissedStatus(status), 8000);
      return () => window.clearTimeout(timeout);
    },
    [status]
  );

  const isManualFeedback =
    status.phase === "checking" || status.phase === "downloading"
      ? status.initiation === "manual"
      : status.phase === "up-to-date" || status.phase === "error";

  if (
    !(isDesktopShell && (isReady || isManualFeedback)) ||
    dismissedStatus === status
  ) {
    return null;
  }

  if (!isReady) {
    const label = getFeedbackLabel(status);
    let Icon = LoadingIcon;
    if (status.phase === "error") {
      Icon = ErrorIcon;
    } else if (status.phase === "up-to-date") {
      Icon = SuccessIcon;
    }

    return (
      <output
        aria-live="polite"
        className="no-drag pointer-events-auto flex h-full shrink-0 items-center gap-1.5 pr-3 text-(length:--chrome-text)"
        ref={outputRef}
      >
        <GlyphView
          className={cn(
            "size-(--chrome-icon)",
            (status.phase === "checking" || status.phase === "downloading") &&
              "animate-spin"
          )}
          color="currentColor"
          icon={Icon}
          strokeWidth={2}
        />
        <span>{label}</span>
      </output>
    );
  }

  return <DesktopUpdateReadyButton restartToUpdate={restartToUpdate} />;
};

const DesktopUpdateReadyButton = ({
  restartToUpdate,
}: {
  restartToUpdate: () => Promise<void>;
}) => {
  const [actionState, setActionState] = useState<
    "ready" | "preparing" | "restart"
  >("ready");

  const handleClick = () => {
    if (actionState === "restart") {
      restartToUpdate().catch((error) => {
        console.error("[updater] failed to restart to apply update", error);
      });
      return;
    }

    if (actionState === "preparing") {
      return;
    }

    setActionState("preparing");
    window.setTimeout(() => {
      setActionState("restart");
    }, 720);
  };
  let Icon = ExportIcon;
  if (actionState === "preparing") {
    Icon = LoadingIcon;
  } else if (actionState === "restart") {
    Icon = SuccessIcon;
  }
  const label =
    actionState === "restart" ? "Restart To Apply Update" : "Update";

  return (
    <div
      className="no-drag pointer-events-auto flex h-full shrink-0 items-center pr-2"
      style={{ WebkitAppRegion: "no-drag" } as CSSProperties}
    >
      <Button
        aria-live="polite"
        disabled={actionState === "preparing"}
        onClick={handleClick}
        size="chrome"
        variant="default"
      >
        <GlyphView
          className={actionState === "preparing" ? "animate-spin" : undefined}
          color="currentColor"
          icon={Icon}
          strokeWidth={2}
        />
        <span>{label}</span>
      </Button>
    </div>
  );
};

const getFeedbackLabel = (status: DesktopUpdateStatus) => {
  switch (status.phase) {
    case "checking":
      return "Checking for updates...";
    case "downloading":
      return `Downloading update ${Math.round(status.percent)}%`;
    case "up-to-date":
      return "PunchPress is up to date";
    case "error":
      return "Could not check for updates";
    case "idle":
    case "ready":
      return "";
    default:
      return "";
  }
};
