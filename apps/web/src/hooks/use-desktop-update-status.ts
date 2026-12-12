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
  const hasReceivedStatusEvent = useRef(false);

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

  const restartToUpdate = () => {
    return updaterCommands?.restartToUpdate() ?? Promise.resolve();
  };

  return {
    isDesktopShell: Boolean(updaterCommands),
    restartToUpdate,
    status,
  };
};
