import { useEffect, useRef, useState } from "react";

export interface ExitPresenceState<T> {
  phase: "closing" | "open";
  value: T;
}

export const useExitPresence = <T>(
  value: T,
  isVisible: boolean,
  stateKey: string | null | undefined,
  exitDurationMs: number
): ExitPresenceState<T> | null => {
  const [presenceState, setPresenceState] =
    useState<ExitPresenceState<T> | null>(null);
  const valueRef = useRef(value);

  valueRef.current = value;

  useEffect(() => {
    if (isVisible && stateKey) {
      setPresenceState({
        phase: "open",
        value: valueRef.current,
      });
      return;
    }

    setPresenceState((current) =>
      current ? { ...current, phase: "closing" } : null
    );

    if (typeof window === "undefined") {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setPresenceState((current) =>
        current?.phase === "closing" ? null : current
      );
    }, exitDurationMs);

    return () => window.clearTimeout(timeoutId);
  }, [exitDurationMs, isVisible, stateKey]);

  return presenceState;
};
