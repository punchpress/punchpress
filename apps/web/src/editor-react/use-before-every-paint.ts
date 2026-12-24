import { useLayoutEffect } from "react";

export const useBeforeEveryPaint = (run: () => void) => {
  useLayoutEffect(() => {
    run();
  });
};
