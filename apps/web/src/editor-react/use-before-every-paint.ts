import { useEffectEvent, useLayoutEffect } from "react";

export const useBeforeEveryPaint = (run: () => void) => {
  const onCommit = useEffectEvent(run);

  useLayoutEffect(() => {
    onCommit();
  });
};
