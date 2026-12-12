import { useEffect, useEffectEvent, useState } from "react";

export interface HostPointerPosition {
  x: number;
  y: number;
}

export const useThrottledHostPointer = (
  hostElement: HTMLDivElement | null,
  resolvePosition: (
    hostElement: HTMLDivElement,
    event: PointerEvent
  ) => HostPointerPosition | null
) => {
  const [position, setPosition] = useState<HostPointerPosition | null>(null);
  const resolve = useEffectEvent(resolvePosition);

  useEffect(() => {
    if (!hostElement) {
      setPosition(null);
      return;
    }

    let frameId = 0;
    let pendingPosition: HostPointerPosition | null = null;

    const flushPosition = () => {
      frameId = 0;
      setPosition(pendingPosition);
    };

    const schedulePosition = (nextPosition: HostPointerPosition | null) => {
      pendingPosition = nextPosition;

      if (frameId) {
        return;
      }

      frameId = window.requestAnimationFrame(flushPosition);
    };

    const handlePointerMove = (event: PointerEvent) => {
      schedulePosition(resolve(hostElement, event));
    };

    const handlePointerLeave = () => {
      schedulePosition(null);
    };

    hostElement.addEventListener("pointermove", handlePointerMove, true);
    hostElement.addEventListener("pointerleave", handlePointerLeave);

    return () => {
      hostElement.removeEventListener("pointermove", handlePointerMove, true);
      hostElement.removeEventListener("pointerleave", handlePointerLeave);

      if (frameId) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [hostElement]);

  return [position, setPosition] as const;
};
