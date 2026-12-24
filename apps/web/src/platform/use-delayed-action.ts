import { useEffect } from "react";
import { useLatestCallback } from "./use-latest-callback";

export const useDelayedAction = <Target>(
  target: Target | null,
  delayMs: number,
  run: (target: Target) => void
) => {
  const onElapsed = useLatestCallback(run);

  useEffect(() => {
    if (target === null) {
      return;
    }

    const timer = window.setTimeout(() => onElapsed(target), delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs, onElapsed, target]);
};
