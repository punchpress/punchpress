import { useEffect, useEffectEvent } from "react";

export const useAnimationFrameLoop = (active: boolean, onFrame: () => void) => {
  const handleFrame = useEffectEvent(onFrame);

  useEffect(() => {
    if (!active) {
      return;
    }

    let frameId = 0;
    const tick = () => {
      handleFrame();
      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [active]);
};
