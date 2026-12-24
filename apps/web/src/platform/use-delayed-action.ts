import { useEffect, useEffectEvent } from "react";

export const useDelayedAction = <Target>(
  target: Target | null,
  delayMs: number,
  run: (target: Target) => void
) => {
  const onElapsed = useEffectEvent(run);

  useEffect(() => {
    if (target === null) {
      return;
    }

    const timer = window.setTimeout(() => onElapsed(target), delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs, target]);
};
