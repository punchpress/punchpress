import { useLayoutEffect } from "react";
import { useLatestCallback } from "./use-latest-callback";

export const useUnmount = (run: () => void) => {
  const onUnmount = useLatestCallback(run);

  useLayoutEffect(() => () => onUnmount(), [onUnmount]);
};
