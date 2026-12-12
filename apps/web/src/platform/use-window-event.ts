import { useEffect, useEffectEvent } from "react";

export const useWindowEvent = <K extends keyof WindowEventMap>(
  type: K,
  listener: (event: WindowEventMap[K]) => void,
  options?: AddEventListenerOptions | boolean
) => {
  const onEvent = useEffectEvent(listener);

  useEffect(() => {
    window.addEventListener(type, onEvent, options);
    return () => window.removeEventListener(type, onEvent, options);
  }, [type, options]);
};
