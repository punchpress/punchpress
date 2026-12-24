import { useLayoutEffect } from "react";

export const useElementFlag = (
  element: HTMLElement | null | undefined,
  datasetKey: string,
  active = true
) => {
  useLayoutEffect(() => {
    if (!(element && active)) {
      return;
    }

    const previous = element.dataset[datasetKey];
    element.dataset[datasetKey] = "true";

    return () => {
      if (previous) {
        element.dataset[datasetKey] = previous;
      } else {
        delete element.dataset[datasetKey];
      }
    };
  }, [active, datasetKey, element]);
};
