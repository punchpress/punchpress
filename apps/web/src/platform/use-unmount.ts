import { useEffectEvent, useLayoutEffect } from "react";

export const useUnmount = (run: () => void) => {
  const onUnmount = useEffectEvent(run);

  useLayoutEffect(() => () => onUnmount(), []);
};
