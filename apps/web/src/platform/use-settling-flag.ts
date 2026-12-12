import { useEffect, useState } from "react";

export const useSettlingFlag = (motionKey: string, durationMs: number) => {
  const [isSettling, setIsSettling] = useState(true);

  useEffect(() => {
    if (!motionKey) {
      return;
    }

    setIsSettling(true);
    const timeoutId = window.setTimeout(() => {
      setIsSettling(false);
    }, durationMs);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [durationMs, motionKey]);

  return isSettling;
};
