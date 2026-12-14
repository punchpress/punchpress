import type { DesktopUpdateStatus } from "@punchpress/desktop-ipc";
import { useEffect, useRef, useState } from "react";
import { useElectronIpcEvent } from "@/hooks/use-electron-ipc-event";

const IDLE_UPDATE_STATUS: DesktopUpdateStatus = { phase: "idle" };

export const useDesktopUpdateStatus = () => {
  const updaterCommands =
    typeof window === "undefined"
      ? undefined
      : window.electron?.updaterCommands;
  const [status, setStatus] = useState<DesktopUpdateStatus>(IDLE_UPDATE_STATUS);
  const [open, setOpen] = useState(false);
  const [deferred, setDeferred] = useState(false);
  const hasReceivedStatusEvent = useRef(false);

  useElectronIpcEvent(updaterCommands?.onShow, () => setOpen(true));
  useElectronIpcEvent(updaterCommands?.onStatusChange, (nextStatus) => {
    hasReceivedStatusEvent.current = true;
    setStatus(nextStatus);
  });

  useEffect(() => {
    if (!updaterCommands) {
      setStatus(IDLE_UPDATE_STATUS);
      return;
    }

    let isSubscribed = true;

    updaterCommands
      .getStatus()
      .then((nextStatus) => {
        if (isSubscribed && !hasReceivedStatusEvent.current) {
          setStatus(nextStatus);
        }
      })
      .catch((error) => {
        console.warn("[updater] failed to read desktop update status", error);
      });

    return () => {
      isSubscribed = false;
    };
  }, [updaterCommands]);

  if (!updaterCommands) {
    return null;
  }

  return {
    commands: updaterCommands,
    defer: () => {
      setDeferred(true);
      setOpen(false);
    },
    open,
    setOpen,
    showBadge: status.phase === "ready" && !deferred,
    status,
  };
};

export type DesktopUpdate = NonNullable<
  ReturnType<typeof useDesktopUpdateStatus>
>;
