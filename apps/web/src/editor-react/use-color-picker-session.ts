import { useEffect } from "react";

interface ColorPickerSession {
  beginHistoryStep: () => void;
  commitHistoryStep: () => void;
  openStateEntry: { open: boolean; resetTimeoutId: number | null };
}

export const useColorPickerSession = ({
  beginHistoryStep,
  commitHistoryStep,
  openStateEntry,
}: ColorPickerSession) => {
  useEffect(() => {
    if (openStateEntry.resetTimeoutId !== null) {
      window.clearTimeout(openStateEntry.resetTimeoutId);
      openStateEntry.resetTimeoutId = null;
    }

    beginHistoryStep();

    return () => {
      commitHistoryStep();

      openStateEntry.resetTimeoutId = window.setTimeout(() => {
        openStateEntry.open = false;
        openStateEntry.resetTimeoutId = null;
      }, 0);
    };
  }, [beginHistoryStep, commitHistoryStep, openStateEntry]);
};
