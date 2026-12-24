import { type EffectCallback, useLayoutEffect } from "react";

export const useCanvasSession = (start: EffectCallback) => {
  useLayoutEffect(() => start(), [start]);
};
